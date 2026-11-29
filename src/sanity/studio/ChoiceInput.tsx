import { useEffect, useState } from "react";
import { set, unset, useClient, type ArrayOfPrimitivesInputProps, type StringInputProps, type TextInputProps } from "sanity";
import { Box, Button, Flex, Select, Stack, Text, TextInput } from "@sanity/ui";
import { AddIcon } from "@sanity/icons/Add";
import { ALL_SIZES, SIZE_GROUPS } from "../../lib/product-defaults";

/* A dropdown for a text field, as on Mayuri: pick one of the choices, or the "+" beside it to type one
 * that isn't listed. The choices are the given list, plus
 *   used    what other products already have in that field (a GROQ path such as "fabric" or
 *           "sizes[].size"), so a value typed once is offered from then on
 *   query   a GROQ query giving [{title, value}], e.g. the site's pages for a link
 * and the field's own value, so nothing already saved goes missing from the list. */

type Choice = { title: string; value: string };
const API = { apiVersion: "2026-02-01" };

/** A long text (a description) with ready-made wording to start from: picking one fills the box, to
 *  change as needed. */
export function templatesInput(templates: string[]) {
  function TemplatesInput(props: TextInputProps) {
    return (
      <Stack gap={2}>
        <Select
          value=""
          disabled={props.readOnly}
          onChange={(e) => e.currentTarget.value && props.onChange(set(e.currentTarget.value))}
          aria-label="Start from a ready description"
        >
          <option value="">Start from a ready description (then change it as you like)…</option>
          {templates.map((text) => (
            <option key={text} value={text}>
              {text.length > 90 ? `${text.slice(0, 90)}…` : text}
            </option>
          ))}
        </Select>
        {props.renderDefault(props)}
      </Stack>
    );
  }
  return TemplatesInput;
}

export function choiceInput({ what, list = [], used, query }: { what: string; list?: string[]; used?: string; query?: string }) {
  function ChoiceInput(props: StringInputProps) {
    const { value, onChange, readOnly, elementProps } = props;
    const client = useClient(API);
    const [found, setFound] = useState<Choice[] | null>(used || query ? null : []);
    const [draft, setDraft] = useState<string | null>(null);

    useEffect(() => {
      if (!used && !query) return;
      let live = true;
      Promise.all([
        query ? client.fetch<Choice[]>(query) : [],
        used ? client.fetch<string[]>(`array::unique(array::compact(*[_type == "product"].${used}))`) : [],
      ]).then(
        ([q, u]) => live && setFound([...q, ...u.map((v) => ({ title: v, value: v }))]),
        () => live && setFound([])
      );
      return () => {
        live = false;
      };
    }, [client]);

    if (draft !== null) {
      const save = () => {
        const v = draft.trim();
        onChange(v ? set(v) : unset());
        setDraft(null);
      };
      return (
        <Flex gap={2}>
          <TextInput
            autoFocus
            value={draft}
            placeholder={`Type the new ${what.replace(/^(a|an|the) /, "")}`}
            onChange={(e) => setDraft(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                save();
              }
              if (e.key === "Escape") setDraft(null);
            }}
            style={{ flex: 1 }}
          />
          <Button text="Add" tone="primary" disabled={!draft.trim()} onClick={save} />
          <Button text="Cancel" mode="ghost" onClick={() => setDraft(null)} />
        </Flex>
      );
    }

    if (found === null) return <Text size={1} muted>Loading…</Text>;
    const seen = new Set<string>();
    const options = [...list.map((v) => ({ title: v, value: v })), ...found, ...(value ? [{ title: value, value }] : [])].filter(
      (c) => c.value && !seen.has(c.value) && seen.add(c.value)
    );
    // The list, and beside it "+" to type one that isn't in it
    return (
      <Flex gap={2}>
        <Box flex={1}>
          <Select {...elementProps} disabled={readOnly} value={value ?? ""} onChange={(e) => onChange(e.currentTarget.value ? set(e.currentTarget.value) : unset())}>
            <option value="">{`Select ${what}…`}</option>
            {options.map((c) => (
              <option key={c.value} value={c.value}>
                {c.title}
              </option>
            ))}
          </Select>
        </Box>
        <Button
          icon={AddIcon}
          mode="ghost"
          tone="primary"
          disabled={readOnly}
          onClick={() => setDraft("")}
          title={`Add a new ${what.replace(/^(a|an|the) /, "")} that isn't in the list`}
          aria-label={`Add a new ${what.replace(/^(a|an|the) /, "")}`}
        />
      </Flex>
    );
  }
  return ChoiceInput;
}

/** A collection's sizes as chips to tap on and off, in rows (Clothing, Blouse, Kids), kept in size order. */
export function SizeChipsInput(props: ArrayOfPrimitivesInputProps) {
  const value = (props.value ?? []) as string[];
  const toggle = (size: string) => {
    const next = ALL_SIZES.filter((s) => (s === size ? !value.includes(s) : value.includes(s)));
    props.onChange(next.length ? set(next) : unset());
  };
  return (
    <Stack gap={3}>
      {SIZE_GROUPS.map(([group, sizes]) => (
        <Flex key={group} gap={2} wrap="wrap" align="center">
          <Text size={1} muted style={{ width: 64 }}>
            {group}
          </Text>
          {sizes.map((size) => {
            const on = value.includes(size);
            return (
              <Button
                key={size}
                text={size}
                fontSize={1}
                padding={2}
                mode={on ? "default" : "ghost"}
                tone={on ? "primary" : "default"}
                aria-pressed={on}
                disabled={props.readOnly}
                onClick={() => toggle(size)}
              />
            );
          })}
        </Flex>
      ))}
    </Stack>
  );
}

/** The pages a link can go to: the site's pages, every collection and every product. ("+ Add new or
 *  edit" types any other, such as an https:// address.) */
export const linkInput = choiceInput({
  what: "a page",
  query: `[
    { "title": "Home", "value": "/" },
    { "title": "Shop: all products", "value": "/shop" },
    { "title": "Shop: New Arrivals", "value": "/shop?tag=new" },
    { "title": "Shop: Best Sellers", "value": "/shop?sort=rating" },
    { "title": "My Orders", "value": "/orders/my" },
    { "title": "Track Order", "value": "/orders/track" },
    { "title": "Wishlist", "value": "/wishlist" },
    { "title": "Contact us", "value": "/contact-us" },
    { "title": "Shipping Policy", "value": "/shipping-policy" },
    { "title": "Returns & Refunds", "value": "/refund-policy" },
    { "title": "Privacy Policy", "value": "/privacy-policy" },
    { "title": "Terms and Conditions", "value": "/terms-and-conditions" }
  ] + (*[_type in ["category", "product"] && defined(slug.current) && !(_id in path("drafts.**"))]
    | order(_type asc, coalesce(orderRank, 0) asc, title asc) {
      "title": select(_type == "category" => "Collection: ", "Product: ") + title,
      "value": select(_type == "category" => "/shop?category=", "/product/") + slug.current
    })`,
});
