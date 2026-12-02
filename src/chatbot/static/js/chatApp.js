document.addEventListener("alpine:init", () => {
    Alpine.data("chatApp", () => ({
        input: "",
        isLoading: false,
        messages: [],
        history: [],
        storage_key: 'chat_history_v1',

        init() {
            const saved = localStorage.getItem(this.storage_key);
            if (saved) {
                try {
                    this.messages = JSON.parse(saved);
                } catch (err) {
                    this.messages = [];
                }
            }
            this.$nextTick(() => this.scrollToBottom());

            // cross page sync
            window.addEventListener('storage', (e) => {
                if (e.key === this.storage_key) {
                    this.messages = JSON.parse(e.newValue || '[]');
                }
            });
        },

        save() {
            try {
                const toSave = this.messages.slice(-100);
                localStorage.setItem(this.storage_key, JSON.stringify(toSave));
            } catch (err) {
                console.warn("cannot to save history", err);
            }
        },

        clearHistory() {
            if (!confirm('confirm to clear the history')) return;
            this.messages = [];
            this.history = [];
            localStorage.removeItem(this.storage_key);
        },

        renderMarkdown(text) {
            if (!text) return '';
            // remove unsupported unicode chars
            const html = marked.parse(text.replace(/^[\u200B\u200C\u200D\u200E\u200F\uFEFF]/, ""), { breaks: true, gfm: true });
            return DOMPurify.sanitize(html);
        },

        async sendMessage() {
            const text = this.input.trim();
            if (!text || this.isLoading) return;

            // add user message
            this.messages.push({ role: "user", content: text });
            this.history.push({ role: "user", content: text });
            this.input = "";
            this.isLoading = true;

            // reserve space for llm message
            this.messages.push({ role: "assistant", content: "", streaming: true });
            // keep the reactive proxy, not the raw object, so later
            // mutations to content/streaming trigger a re-render
            const aiMsg = this.messages[this.messages.length - 1];
            this.save();

            await this.$nextTick();
            this.scrollToBottom();

            // make sse request
            try {
                const res = await fetch("/api/chat", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        message: text,
                        history: this.history.slice(0, -1),
                        model: 'deepseek-flash'
                    }),
                });

                if (!res.ok || !res.body) {
                    throw new Error(`HTTP ${res.status}`);
                }

                const reader = res.body.getReader();
                const decoder = new TextDecoder();
                let buffer = "";

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    buffer += decoder.decode(value, { stream: true });

                    // SSE events are separated by a blank line
                    const events = buffer.split("\n\n");
                    buffer = events.pop() ?? ""; // keep the incomplete tail

                    for (const event of events) {
                        const dataLine = event
                            .split("\n")
                            .find((l) => l.startsWith("data:"));

                        if (!dataLine) continue;

                        const payload = dataLine.slice(5).trim();
                        if (!payload || payload === "[DONE]") continue;

                        const data = JSON.parse(payload);
                        if (data.error) {
                            aiMsg.content = "WARN: " + data.error;
                            aiMsg.streaming = false;
                        } else if (data.content) {
                            aiMsg.content += data.content;
                        }
                    }

                    this.scrollToBottom();
                }
            } catch (err) {
                aiMsg.content = "request failed, please retry";
            } finally {
                aiMsg.streaming = false;
                this.history.push({
                    role: "assistant",
                    content: aiMsg.content,
                });
                this.isLoading = false;
                this.scrollToBottom();
            }
        },

        scrollToBottom() {
            const el = this.$refs.chatContainer;
            if (el) {
                el.scrollTop = el.scrollHeight;
            }
        },
    }));
});
