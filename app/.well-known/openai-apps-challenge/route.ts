export const dynamic = "force-dynamic";

export async function GET() {
  const challenge = process.env.OPENAI_DOMAIN_CHALLENGE;
  if (!challenge) return new Response("OpenAI domain challenge is not configured.\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
