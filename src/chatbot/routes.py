from typing import Any, Generator

from flask import Blueprint, request, Response, render_template
import json

from chatbot.common import default_model

from chatbot.services.deepseek import stream_chat

chat_bp = Blueprint('chat', __name__, url_prefix='/')

@chat_bp.route("/")
def index() -> str:
    return render_template("index.html")

@chat_bp.route("/chat")
def chat_page() -> str:
    return render_template("chat.html")

@chat_bp.route('/api/chat', methods=["POST"])
def chat() -> Response:
    data = request.get_json()
    user_message = data.get("message")
    history = data.get('history', [])

    model = data.get('model', default_model)

    messages: list[dict[str, str]] = [
        {'role':'system', 'content':"you are helpful ai assiatant.perfer to answer using simplified Chinese."}
    ]
    messages.extend(history)
    messages.append({'role':"user", "content": user_message})

    def generate() -> Generator[str, Any, None]:
        try:
            for chunk in stream_chat(messages):
                yield f"data: {json.dumps({'content': chunk})}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
            yield "data: [DONE]\n\n"


    return Response(
        generate(),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        }
    )