-- Preview links for a business's website draft (/preview/b/<code>), so the
-- admin can send any business a look at the site they're building before it
-- goes live. Made on first use from the builder's Share preview. Not indexed.

alter table public.web_editors
    add column if not exists preview_code text unique;
