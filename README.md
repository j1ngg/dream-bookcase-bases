# Dream Bookcase for Bases

An Obsidian Bases view that arranges your book notes on a floor-to-ceiling bookcase. Cover artwork influences each cloth spine; page counts set spine widths. Select a spine to see its cover and rating, then choose **Open book** to open the note.

## Requirements

- Obsidian 1.10.0 or newer with Bases available.
- A Base containing book notes. Use its filters to choose which notes appear.

The view reads these optional note properties:

| Property | Use |
| --- | --- |
| `title` | Spine title; falls back to the note filename. |
| `author` | Spine author. |
| `cover image` | Vault image link used for the spine palette, texture, and selection cover. |
| `pages` | Positive number used to size the spine; missing values use a medium width. |
| `rating` | Shown in the selection view. |
| `date finished` | Year used for shelf labels when the Base has no group. |

## Add the view

In a Base, add a new view and select **Dream Bookcase**. The view type is `dream-bookcase`; a minimal Base view definition is:

```yaml
views:
  - type: dream-bookcase
    name: Bookcase
```

With no Base grouping, books appear on shelves by the year in `date finished`, with undated books on their own shelf. Use the Base's **Group** control to organize shelves by another property, such as genre. A group that exceeds one physical shelf continues on the next shelf under the same label.

Select a spine to inspect the cover and rating. Choose **Open book** to open the note. **Return to shelf**, clicking outside, or Escape closes the selection. Command or Control-click opens the note in a new tab. The view respects your reduced motion setting.

## Install before community directory approval

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest release.
2. Put all three files in `<your vault>/.obsidian/plugins/dream-bookcase-bases/`.
3. Enable **Dream Bookcase for Bases** in Obsidian's Community plugins settings.

Once listed in Obsidian's Community plugins directory, install it from there instead.

## Privacy and behavior

The plugin reads the notes and linked images already in your vault. It does not edit notes, send data over the network, or use telemetry. Cover images must be available as vault links; remote image URLs are not fetched. The visual spine is an interpretation of cover artwork, not a scan of a physical book spine. Mobile compatibility has not yet been verified.

## License

MIT. See [LICENSE](LICENSE).
