import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { randomToken, sha256, s256, constantTimeEquals } from "@/lib/security";
import { getAppUrl, isSecureRedirectUri } from "@/lib/urls";
import { DEFAULT_SCOPES, parseScopes, SUPPORTED_SCOPES } from "@/lib/oauth-constants";

export type OAuthClientView = {
  clientId: string;
  clientName: string;
  redirectUris: string[];
};

export async function findOAuthClient(clientId: string): Promise<OAuthClientView | null> {
  const client = await db.oAuthClient.findUnique({ where: { clientId } });
  if (!client) return null;
  let redirectUris: string[];
  try {
    redirectUris = JSON.parse(client.redirectUris) as string[];
  } catch {
    return null;
  }
  return { clientId: client.clientId, clientName: client.clientName, redirectUris };
}

export function validateOAuthRequest(params: URLSearchParams, client: OAuthClientView) {
  const redirectUri = params.get("redirect_uri") ?? "";
  const codeChallenge = params.get("code_challenge") ?? "";
  const method = params.get("code_challenge_method") ?? "";
  const state = params.get("state") ?? "";
  const responseType = params.get("response_type");
  const requestedResource = params.get("resource");
  const canonicalResource = `${getAppUrl()}${"/api/mcp"}`;
  const scopes = parseScopes(params.get("scope"));
  const effectiveScopes = scopes.length ? scopes : DEFAULT_SCOPES;
  const invalidScopes = effectiveScopes.filter((scope) => !SUPPORTED_SCOPES.includes(scope as (typeof SUPPORTED_SCOPES)[number]));

  if (responseType !== "code") return { error: "unsupported_response_type" as const };
  if (!client.redirectUris.includes(redirectUri) || !isSecureRedirectUri(redirectUri)) return { error: "invalid_redirect_uri" as const };
  if (method !== "S256" || !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) return { error: "invalid_request" as const };
  if (!state || state.length > 512) return { error: "invalid_request" as const };
  if (invalidScopes.length) return { error: "invalid_scope" as const };
  if (requestedResource && requestedResource.replace(/\/$/, "") !== canonicalResource.replace(/\/$/, "")) {
    return { error: "invalid_target" as const };
  }
  return {
    value: {
      redirectUri,
      codeChallenge,
      state,
      resource: canonicalResource,
      scopes: effectiveScopes
    }
  };
}

export async function createAuthorizationCode(input: {
  clientId: string;
  userId: string;
  organizationId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string[];
  resource: string;
}) {
  const rawCode = randomToken(32);
  await db.oAuthAuthorizationCode.create({
    data: {
      codeHash: sha256(rawCode),
      clientId: input.clientId,
      userId: input.userId,
      organizationId: input.organizationId,
      redirectUri: input.redirectUri,
      codeChallenge: input.codeChallenge,
      codeChallengeMethod: "S256",
      scopes: input.scopes.join(" "),
      resource: input.resource,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    }
  });
  return rawCode;
}

export async function exchangeAuthorizationCode(input: {
  code: string;
  clientId: string;
  redirectUri: string;
  codeVerifier: string;
  resource?: string;
}) {
  const codeHash = sha256(input.code);
  const authorizationCode = await db.oAuthAuthorizationCode.findUnique({ where: { codeHash } });
  if (!authorizationCode || authorizationCode.clientId !== input.clientId || authorizationCode.redirectUri !== input.redirectUri || authorizationCode.usedAt || authorizationCode.expiresAt.getTime() <= Date.now()) {
    throw new Error("invalid_grant");
  }
  if (input.resource && input.resource.replace(/\/$/, "") !== authorizationCode.resource.replace(/\/$/, "")) throw new Error("invalid_grant");
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(input.codeVerifier) || !constantTimeEquals(s256(input.codeVerifier), authorizationCode.codeChallenge)) {
    throw new Error("invalid_grant");
  }

  const accessToken = `gbat_${randomToken(32)}`;
  const refreshToken = `gbrt_${randomToken(40)}`;
  const familyId = randomToken(24);
  const now = Date.now();
  await db.$transaction(async (tx: Prisma.TransactionClient) => {
    const consumed = await tx.oAuthAuthorizationCode.updateMany({
      where: { id: authorizationCode.id, usedAt: null, expiresAt: { gt: new Date(now) } },
      data: { usedAt: new Date(now) }
    });
    if (consumed.count !== 1) throw new Error("invalid_grant");
    await tx.oAuthToken.createMany({
      data: [
        {
          tokenHash: sha256(accessToken),
          kind: "access_token",
          familyId,
          clientId: authorizationCode.clientId,
          userId: authorizationCode.userId,
          organizationId: authorizationCode.organizationId,
          scopes: authorizationCode.scopes,
          resource: authorizationCode.resource,
          expiresAt: new Date(now + 60 * 60 * 1000)
        },
        {
          tokenHash: sha256(refreshToken),
          kind: "refresh_token",
          familyId,
          clientId: authorizationCode.clientId,
          userId: authorizationCode.userId,
          organizationId: authorizationCode.organizationId,
          scopes: authorizationCode.scopes,
          resource: authorizationCode.resource,
          expiresAt: new Date(now + 90 * 24 * 60 * 60 * 1000)
        }
      ]
    });
  });
  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: 3600,
    refresh_token: refreshToken,
    scope: authorizationCode.scopes
  };
}

export async function rotateRefreshToken(rawRefreshToken: string, clientId: string, resource?: string) {
  const existing = await db.oAuthToken.findUnique({ where: { tokenHash: sha256(rawRefreshToken) } });
  if (!existing || existing.kind !== "refresh_token" || existing.clientId !== clientId) throw new Error("invalid_grant");
  if (existing.revokedAt) {
    // Refresh-token reuse may indicate theft. Revoke every token in the family.
    await db.oAuthToken.updateMany({
      where: { familyId: existing.familyId, clientId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    throw new Error("invalid_grant");
  }
  if (existing.expiresAt.getTime() <= Date.now()) throw new Error("invalid_grant");
  if (resource && resource.replace(/\/$/, "") !== existing.resource.replace(/\/$/, "")) throw new Error("invalid_grant");
  const accessToken = `gbat_${randomToken(32)}`;
  const refreshToken = `gbrt_${randomToken(40)}`;
  const now = Date.now();
  await db.$transaction(async (tx: Prisma.TransactionClient) => {
    const rotated = await tx.oAuthToken.updateMany({
      where: { id: existing.id, revokedAt: null, expiresAt: { gt: new Date(now) } },
      data: { revokedAt: new Date(now) }
    });
    if (rotated.count !== 1) throw new Error("invalid_grant");
    await tx.oAuthToken.createMany({
      data: [
        {
          tokenHash: sha256(accessToken), kind: "access_token", familyId: existing.familyId, clientId: existing.clientId,
          userId: existing.userId, organizationId: existing.organizationId, scopes: existing.scopes,
          resource: existing.resource, expiresAt: new Date(now + 60 * 60 * 1000)
        },
        {
          tokenHash: sha256(refreshToken), kind: "refresh_token", familyId: existing.familyId, clientId: existing.clientId,
          userId: existing.userId, organizationId: existing.organizationId, scopes: existing.scopes,
          resource: existing.resource, expiresAt: new Date(now + 90 * 24 * 60 * 60 * 1000)
        }
      ]
    });
  });
  return { access_token: accessToken, token_type: "Bearer", expires_in: 3600, refresh_token: refreshToken, scope: existing.scopes };
}

export async function authenticateAccessToken(rawToken: string) {
  const token = await db.oAuthToken.findUnique({
    where: { tokenHash: sha256(rawToken) },
    include: { organization: true }
  });
  if (!token || token.kind !== "access_token" || token.revokedAt || token.expiresAt.getTime() <= Date.now()) return null;
  const expectedResource = `${getAppUrl()}/api/mcp`.replace(/\/$/, "");
  if (token.resource.replace(/\/$/, "") !== expectedResource) return null;
  return {
    userId: token.userId,
    organizationId: token.organizationId,
    organizationName: token.organization.name,
    scopes: parseScopes(token.scopes),
    clientId: token.clientId
  };
}

export async function revokeToken(rawToken: string, clientId: string) {
  const token = await db.oAuthToken.findUnique({
    where: { tokenHash: sha256(rawToken) },
    select: { clientId: true, familyId: true }
  });
  if (!token || token.clientId !== clientId) return;
  await db.oAuthToken.updateMany({
    where: { familyId: token.familyId, clientId, revokedAt: null },
    data: { revokedAt: new Date() }
  });
}
