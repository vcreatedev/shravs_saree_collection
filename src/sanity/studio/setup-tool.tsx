"use client";

import { useEffect, useState } from "react";
import { useClient } from "sanity";
import { Badge, Box, Card, Flex, Heading, Spinner, Stack, Text } from "@sanity/ui";
import { ORDERS_API_VERSION } from "./order-api";

/* Setup: which of the site's integrations have their keys on this deployment
   (app/api/admin/setup). Keys are added in Vercel → Project → Settings →
   Environment Variables, then the site is redeployed. */

type Check = {
  name: string;
  purpose: string;
  status: "ok" | "missing" | "optional" | "warn";
  keys: { name: string; set: boolean }[];
  detail?: string;
};
type Setup = {
  environment: { vercel: string; dataset: string; projectId: string; siteUrl: string; appUrl: string };
  checks: Check[];
};

const BADGE: Record<Check["status"], { tone: "positive" | "critical" | "caution" | "default"; label: string }> = {
  ok: { tone: "positive", label: "Ready" },
  missing: { tone: "critical", label: "Needs keys" },
  warn: { tone: "caution", label: "Check" },
  optional: { tone: "default", label: "Optional" },
};

export function SetupTool() {
  const client = useClient({ apiVersion: ORDERS_API_VERSION });
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = client.config().token;
    fetch("/api/admin/setup", { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(async (res) => {
        if (!res.ok) throw new Error(res.status === 401 ? "Only editors of this project can see Setup." : `Setup check failed (${res.status}).`);
        setSetup(await res.json());
      })
      .catch((err: Error) => setError(err.message));
  }, [client]);

  return (
    <Card height="fill" overflow="auto" padding={4}>
      <Box style={{ maxWidth: 860, margin: "0 auto" }}>
        <Stack gap={4}>
          <Heading size={2}>Setup</Heading>
          <Text size={1} muted>
            Each integration works once its keys are added in Vercel → Project → Settings → Environment Variables (for
            Production, Preview or both), followed by a redeploy. Only whether a key is set is shown here, never its value.
          </Text>

          {error && (
            <Card padding={3} radius={2} tone="critical">
              <Text size={1}>{error}</Text>
            </Card>
          )}
          {!setup && !error && <Spinner muted />}

          {setup && (
            <>
              <Card padding={3} radius={2} tone="transparent" border>
                <Text size={1}>
                  This deployment: <strong>{setup.environment.vercel}</strong> · dataset{" "}
                  <strong>{setup.environment.dataset}</strong> · {setup.environment.appUrl}
                </Text>
              </Card>
              {setup.checks.map((check) => (
                <Card key={check.name} padding={3} radius={2} border tone={check.status === "missing" ? "critical" : check.status === "warn" ? "caution" : "default"}>
                  <Stack gap={3}>
                    <Flex align="center" gap={2}>
                      <Badge tone={BADGE[check.status].tone}>{BADGE[check.status].label}</Badge>
                      <Text weight="semibold">{check.name}</Text>
                    </Flex>
                    <Text size={1} muted>
                      {check.purpose}
                    </Text>
                    <Flex gap={2} wrap="wrap">
                      {check.keys.map((key) => (
                        <Badge key={key.name} tone={key.set ? "positive" : "default"}>
                          {key.set ? "✓" : "○"} {key.name}
                        </Badge>
                      ))}
                    </Flex>
                    {check.detail && <Text size={1}>{check.detail}</Text>}
                  </Stack>
                </Card>
              ))}
            </>
          )}
        </Stack>
      </Box>
    </Card>
  );
}
