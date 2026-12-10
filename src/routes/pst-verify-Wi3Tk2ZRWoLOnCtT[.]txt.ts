import { createFileRoute } from "@tanstack/react-router";

const TOKEN = "Wi3Tk2ZRWoLOnCtT";

export const Route = createFileRoute("/pst-verify-Wi3Tk2ZRWoLOnCtT.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(TOKEN, {
          status: 200,
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "no-cache",
          },
        }),
    },
  },
});
