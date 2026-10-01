document.addEventListener("alpine:init", () => {
    Alpine.data("chatApp", () => ({
        input: "",
        isLoading: false,
        messages: [],
        history: [],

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
            await this.$nextTick();
            this.scrollToBottom();

            // make sse request
            try {
                const res = await fetch("/chat", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        message: text,
                        history: this.history.slice(0, -1),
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
