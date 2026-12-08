import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOKEN_REGEX = /^[a-f0-9]{24,64}$/;
const REPO_REGEX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

const PRIVACY_HEADERS = {
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
} as const;

function notFoundResponse(): Response {
  return new Response("Not Found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      ...PRIVACY_HEADERS,
    },
  });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
): Promise<Response> {
  const { token } = await context.params;
  if (!token || !TOKEN_REGEX.test(token)) {
    return notFoundResponse();
  }

  const repo = process.env.CV_VAULT_REPO?.trim();
  const pat = process.env.CV_VAULT_TOKEN?.trim();
  if (!repo || !pat || !REPO_REGEX.test(repo)) {
    return new Response("Service Unavailable", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        ...PRIVACY_HEADERS,
      },
    });
  }

  const upstreamUrl = `https://api.github.com/repos/${repo}/contents/pdfs/${token}.pdf`;

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${pat}`,
        Accept: "application/vnd.github.raw+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "omar0gamal-portfolio-cv-vault",
      },
      cache: "no-store",
    });
  } catch {
    return notFoundResponse();
  }

  if (!upstream.ok || !upstream.body) {
    return notFoundResponse();
  }

  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Content-Disposition": 'inline; filename="Omar_Gamal_CV.pdf"',
    "Cache-Control": "private, max-age=300",
    ...PRIVACY_HEADERS,
  });

  const contentLength = upstream.headers.get("content-length");
  if (contentLength && /^\d+$/.test(contentLength)) {
    headers.set("Content-Length", contentLength);
  }

  return new Response(upstream.body, {
    status: 200,
    headers,
  });
}
