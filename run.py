from flask import Flask

from chatbot import create_app

app = create_app()
if not app:
    import sys
    print("E: cannot create app instance")
    sys.exit(-1)

if __name__ == "__main__":
    app.run(debug=True, threaded=True)