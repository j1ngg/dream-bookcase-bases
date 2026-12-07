# Oak Bookcase for Bases

Oak Bookcase for Bases arranges your book notes on a floor-to-ceiling bookcase. Cover artwork influences each cloth spine; page counts set spine widths. Select a spine to see its cover and rating, then choose **Open book** to open the note.

![Oak Bookcase displaying a library of books across year-labeled shelves](assets/bookcase.png)

![Book selection showing its cover art, author, rating, and actions](assets/book-preview.png)

![Looping demo of browsing the bookcase and opening a book](assets/bookcase-demo.gif)

*The GIF conversion introduces visual glitches; [watch the original video](assets/bookcase-demo.mp4) for the intended smooth interaction.*

## Requirements

- Obsidian 1.10.0 or newer with Bases enabled. This release is desktop-only.
- A Base containing book notes. Use its filters to choose which notes appear.

Choose the properties used by the view from its view menu. Defaults are:

| Property | Use |
| --- | --- |
| `title` | Spine title; falls back to the note filename. |
| `author` | Spine author. |
| `cover image` | Vault image link used for the spine palette, texture, and selection cover. |
| `pages` | Positive number used to size the spine; missing values use a medium width. |
| `rating` | Shown in the selection view. |
| `date finished` | Year used for shelf labels when the Base has no group. |

## Add the view

In a Base, add a new view and select **Oak Bookcase for Bases**. The view type is `oak-bookcase`; a minimal Base view definition is:

```yaml
views:
  - type: oak-bookcase
    name: Bookcase
```

Existing Base files that used the earlier view type continue to work.

Books follow the Base's sort order. With no Base grouping, books appear on shelves by the year in `date finished`, with undated books on their own shelf. Use the Base's **Group** control to organize shelves by another property, such as genre. A group that exceeds one physical shelf continues on the next shelf under the same label. Missing titles use the note filename, and missing page counts use a medium spine width.

Select a spine to inspect the cover and rating. Choose **Open book** to open the note. **Return to shelf**, clicking outside, or Escape closes the selection. Command or Control-click and middle-click open the note in a new tab. Right-click a spine to open Obsidian's file menu. The view respects your reduced motion setting.

The **Load remote cover images** option is off by default. Turn it on in the view menu to use HTTPS cover URLs; this makes the plugin request those remote images. Vault-linked covers work without this option.

## Privacy and behavior

The plugin reads notes and linked images in your vault. It does not edit notes or use telemetry. It makes no network requests unless **Load remote cover images** is enabled. The visual spine is an interpretation of cover artwork, not a scan of a physical book spine.

## License

MIT. See [LICENSE](LICENSE).
