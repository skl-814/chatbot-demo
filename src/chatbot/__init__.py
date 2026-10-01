
from flask import Flask

def create_app(mode:str='dev'):

    app = Flask(__name__)
    if mode == 'dev':
        from chatbot.routes import chat_bp

        app.register_blueprint(chat_bp)

        return app

def main() -> None:
    app = create_app()
    if app is not None:
        app.run(debug=True, threaded=True)