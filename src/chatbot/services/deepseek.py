from typing import Any, Generator

import openai

import os
import dotenv
from openai.types.chat.chat_completion_chunk import ChatCompletionChunk, ChoiceDelta

from chatbot.common import app_root
dotenv.load_dotenv(app_root / ".env")


api_key: str | None = os.environ.get("DEEPSEEK_API_KEY")
if not api_key:
    print("W: deepseek api key not found")

client = openai.OpenAI(
    api_key=api_key,
    base_url="https://api.deepseek.com/v1"
)

def stream_chat(messages:list, model:str="deepseek-flash") -> Generator[str, Any, None]:
    """Call the deepseek api streaming.
    """

    response: openai.Stream[ChatCompletionChunk] = client.chat.completions.create(
        model=model,
        messages=messages,
        stream=True,
        temperature=0.8,
        reasoning_effort='low',
        extra_body={'thinking': {"type":"enabled"}}
    )
    for chunk in response:
        delta: ChoiceDelta = chunk.choices[0].delta
        if delta.content:
            yield delta.content