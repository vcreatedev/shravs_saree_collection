import { useEffect, useState } from "react";
import { set, unset, useClient, type StringInputProps } from "sanity";
import { Button, Flex, Select, Text, TextInput } from "@sanity/ui";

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

/** The pages a button or photo can link to: the shop, every collection and every product. */
export const linkInput = choiceInput({
  what: "a page",
  query: `[
    { "title": "Home", "value": "/" },
    { "title": "Shop: all products", "value": "/shop" },
    { "title": "Contact us", "value": "/contact-us" }
  ] + (*[_type in ["category", "product"] && defined(slug.current) && !(_id in path("drafts.**"))]
    | order(_type asc, coalesce(orderRank, 0) asc, title asc) {
      "title": select(_type == "category" => "Collection: ", "Product: ") + title,
      "value": select(_type == "category" => "/shop?category=", "/product/") + slug.current
    })`,
});
