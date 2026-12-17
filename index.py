from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


PROJECT_DIR = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PORT = 8000


class SplitMateHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PROJECT_DIR), **kwargs)

    def do_GET(self):
        if self.path in ("", "/"):
            self.path = "/index.html"
        super().do_GET()


def main():
    server = ThreadingHTTPServer((HOST, PORT), SplitMateHandler)
    url = f"http://{HOST}:{PORT}/"
    print(f"SplitMate is running at {url}")
    webbrowser.open(url)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping SplitMate...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
    