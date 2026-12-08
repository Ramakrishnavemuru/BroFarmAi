"""
Server-side text completion client for Groq.
"""

import os
import groq
from groq import Groq


# ========================================
# CONFIGURATION
# ========================================

GROQ_API_KEY = os.environ.get("BROFARMAI_GROQ_API_KEY", "")

MODEL = "openai/gpt-oss-120b"

TIMEOUT = 45.0
MAX_RETRIES = 2


# ========================================
# CUSTOM ERROR
# ========================================

class GroqError(Exception):

    def __init__(self, message, status_code=None):
        super().__init__(message)
        self.status_code = status_code


# ========================================
# GROQ COMPLETION
# ========================================

def complete(
    api_key,
    system_prompt,
    prompt,
    model=MODEL,
    temperature=0.7,
    max_tokens=1024,
):

    if not api_key or not api_key.strip():
        raise GroqError("Groq API key is missing.")

    if not isinstance(prompt, str) or not prompt.strip():
        raise GroqError("Prompt cannot be empty.")

    if not isinstance(system_prompt, str):
        raise GroqError("Invalid system prompt.")

    try:

        client = Groq(
            api_key=api_key.strip(),
            timeout=TIMEOUT,
            max_retries=MAX_RETRIES,
        )

        completion = client.chat.completions.create(
            model=model,
            messages=[
                {
                    "role": "system",
                    "content": system_prompt,
                },
                {
                    "role": "user",
                    "content": prompt,
                },
            ],
            temperature=temperature,
            max_tokens=max_tokens,
        )

        if not completion.choices:
            raise GroqError("No completion choices returned.")

        answer = completion.choices[0].message.content

        if not isinstance(answer, str) or not answer.strip():
            raise GroqError("Groq returned an empty response.")

        return answer.strip()

    except groq.APIStatusError as error:

        raise GroqError(
            f"Groq API error: HTTP {error.status_code}: {error}",
            error.status_code,
        ) from error

    except groq.APIConnectionError as error:

        raise GroqError(
            f"Groq connection error: {error}"
        ) from error

    except groq.APIError as error:

        raise GroqError(
            f"Groq SDK error: {error}"
        ) from error


# ========================================
# MAIN TEST
# ========================================

if __name__ == "__main__":

    try:

        response = complete(
            api_key=GROQ_API_KEY,
            system_prompt="You are a helpful AI assistant.",
            prompt="Explain RAG in simple terms.",
        )

        print("\nGroq Response:\n")
        print(response)

    except GroqError as error:

        print("\nGroq Error:")
        print(error)
        print("Status Code:", error.status_code)