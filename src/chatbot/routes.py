from flask import Blueprint, request, Response, render_template
import json

from chatbot.services.deepseek import stream_chat

chat_bp = Blueprint('chat', __name__, url_prefix='/')

@chat_bp.route("/")
def index():
    return render_template("index.html")

@chat_bp.route('/chat', methods=["POST"])
def chat():
    data = request.get_json()
    user_message = data.get("message")
    history = data.get('history', [])

    messages = [
        {'role':'system', 'content':"you are helpful ai assiatant.perfer to answer using simplified Chinese."}
    ]
    messages.extend(history)
    messages.append({'role':"user", "content": user_message})

    def generate():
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