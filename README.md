# Personal homepage

Source of <https://yyzhu37.github.io>. A single static page: no build step, no framework,
nothing loaded from other sites.

```
index.html              all the text and the list of papers
assets/style.css        layout, type and colour
assets/field.js         the interactive sample field in the header
assets/portrait.jpg     portrait (640×800, 4:5)
assets/fonts/           Bricolage Grotesque and Literata, both SIL OFL 1.1
```

## Preview locally

```bash
python3 -m http.server 8000
```

then open `http://localhost:8000`.

## Edit

- **Email and links.** In the header of `index.html`; search for `EMAIL`.
- **Portrait.** Replace `assets/portrait.jpg`; search for `PHOTO` to find the line.
- **Add a paper.** Copy one `<li class="paper">…</li>` block in `index.html` and edit the venue, title,
  authors, one-sentence summary and links. The page owner's name goes in `<span class="me">`.

## Publish

GitHub Pages serves the `main` branch root (`.nojekyll` is present), so a push to `main` updates the site.
