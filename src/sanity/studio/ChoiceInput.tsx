import { useEffect, useState } from "react";
import { set, unset, useClient, type ArrayOfPrimitivesInputProps, type StringInputProps } from "sanity";
import { Button, Flex, Select, Stack, Text, TextInput } from "@sanity/ui";
import { ALL_SIZES, SIZE_GROUPS } from "../../lib/product-defaults";

/* A dropdown for a text field, as on Mayuri: pick one of the choices, or "+ Add new or edit…" to type
 * one that isn't listed (starting from the current one). The choices are the given list, plus
 *   used    what other products already have in that field (a GROQ path such as "fabric" or
 *           "sizes[].size"), so a value typed once is offered from then on
 *   query   a GROQ query giving [{title, value}], e.g. the site's pages for a link
 * and the field's own value, so nothing already saved goes missing from the list. */

type Choice = { title: string; value: string };
const ADD = "__add__";
const API = { apiVersion: "2026-02-01" };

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
            placeholder={`New ${what}`}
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
          <Button text="Save" tone="primary" onClick={save} />
          <Button text="Cancel" mode="ghost" onClick={() => setDraft(null)} />
        </Flex>
      );
    }

    if (found === null) return <Text size={1} muted>Loading…</Text>;
    const seen = new Set<string>();
    const options = [...list.map((v) => ({ title: v, value: v })), ...found, ...(value ? [{ title: value, value }] : [])].filter(
      (c) => c.value && !seen.has(c.value) && seen.add(c.value)
    );
    return (
      <Select
        {...elementProps}
        disabled={readOnly}
        value={value ?? ""}
        onChange={(e) => {
          const v = e.currentTarget.value;
          if (v === ADD) setDraft(value ?? "");
          else onChange(v ? set(v) : unset());
        }}
      >
        <option value="">{`Select ${what}…`}</option>
        {options.map((c) => (
          <option key={c.value} value={c.value}>
            {c.title}
          </option>
        ))}
        <option value={ADD}>+ Add new or edit…</option>
      </Select>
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
