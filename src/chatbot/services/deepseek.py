import openai

import os
import dotenv

from chatbot.common import app_root
dotenv.load_dotenv(app_root / ".env")


api_key = os.environ.get("DEEPSEEK_API_KEY")
if not api_key:
    print("W: deepseek api key not found")

client = openai.OpenAI(
    api_key=api_key,
    base_url="https://api.deepseek.com/v1"
)

def stream_chat(messages:list, model:str="deepseek-flash"):
    """Call the deepseek api streaming.
    """

    response = client.chat.completions.create(
        model=model,
        messages=messages,
        stream=True,
        temperature=0.8
    )
    for chunk in response:
        delta = chunk.choices[0].delta
        if delta.content:
            yield delta.content