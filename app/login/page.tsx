import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Sign in · Goshbuzz" };

type SearchParams = { next?: string | string[]; google?: string | string[] };

export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const nextPath = Array.isArray(params.next) ? params.next[0] : params.next;
  const googleState = Array.isArray(params.google) ? params.google[0] : params.google;
  return <LoginForm nextPath={nextPath} googleState={googleState} />;
}
