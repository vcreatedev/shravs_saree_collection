import { useCallback, useEffect, useState } from "react";
import { useClient } from "sanity";
import { Box, Card, Flex, Stack, Text } from "@sanity/ui";
import { CheckmarkIcon } from "@sanity/icons/Checkmark";
import { DEFAULT_THEME, THEMES, isThemeId, type ThemeId } from "@/lib/theme";

/* Structure → Theme: the site's colours, one card per theme. A click switches the whole site for every
 * visitor: saved at once on Storefront Settings (published, and its draft if there is one), so there is
 * nothing to publish. Midnight Wine until a theme is picked. */

const API = { apiVersion: "2026-02-01" };

export function ThemePane() {
  const client = useClient(API);
  const [current, setCurrent] = useState<ThemeId | null>(null);
  const [saving, setSaving] = useState<ThemeId | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    client
      .fetch<string | null>(`coalesce(*[_id == "drafts.siteSettings"][0].siteTheme, *[_id == "siteSettings"][0].siteTheme)`)
      .then((t) => setCurrent(isThemeId(t) ? t : DEFAULT_THEME), (e: Error) => setError(e.message));
  }, [client]);
  useEffect(load, [load]);

  const choose = async (id: ThemeId) => {
    setSaving(id);
    setError("");
    try {
      const hasDraft = Boolean(await client.fetch(`count(*[_id == "drafts.siteSettings"])`));
      const tx = client.transaction().createIfNotExists({ _id: "siteSettings", _type: "siteSettings" }).patch("siteSettings", (p) => p.set({ siteTheme: id }));
      if (hasDraft) tx.patch("drafts.siteSettings", (p) => p.set({ siteTheme: id }));
      await tx.commit();
      setCurrent(id);
    } catch (err) {
      setError(`Could not switch the theme: ${(err as Error).message}`);
    } finally {
      setSaving(null);
    }
  };

  return (
    <Box padding={4} style={{ maxWidth: 880 }}>
      <Stack gap={4}>
        <Stack gap={2}>
          <Text size={2} weight="semibold">
            Site theme
          </Text>
          <Text size={1} muted>
            The colours of the whole shop, for every visitor. Click one to switch: it is saved at once and the site shows it within a
            minute.
          </Text>
        </Stack>
        {error && (
          <Card padding={3} radius={2} tone="critical">
            <Text size={1}>{error}</Text>
          </Card>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
          {THEMES.map((theme) => {
            const active = current === theme.id;
            return (
              <Card
                key={theme.id}
                as="button"
                type="button"
                padding={3}
                radius={3}
                border
                tone={active ? "positive" : "default"}
                onClick={() => !active && choose(theme.id)}
                disabled={saving !== null}
                style={{ cursor: active ? "default" : "pointer", textAlign: "left", outline: active ? "2px solid #2f7a4a" : undefined }}
                aria-pressed={active}
              >
                <Stack gap={3}>
                  <Flex gap={1}>
                    {theme.swatch.map((colour) => (
                      <span key={colour} style={{ flex: 1, height: 36, borderRadius: 6, background: colour, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.1)" }} />
                    ))}
                  </Flex>
                  <Flex align="center" gap={2}>
                    <Text size={1} weight="semibold" style={{ flex: 1 }}>
                      {theme.name}
                    </Text>
                    {active && <CheckmarkIcon style={{ fontSize: 20, color: "#2f7a4a" }} />}
                    {saving === theme.id && (
                      <Text size={1} muted>
                        Switching…
                      </Text>
                    )}
                  </Flex>
                </Stack>
              </Card>
            );
          })}
        </div>
      </Stack>
    </Box>
  );
}
