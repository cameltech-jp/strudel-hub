import uvicorn

from strudel_hub.config import HOST, PORT


def main():
    uvicorn.run(
        "strudel_hub.app:app",
        host=HOST,
        port=PORT,
        log_level="info",
    )


if __name__ == "__main__":
    main()
