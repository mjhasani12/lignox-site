# LignoX media publication

| Asset | Source | Use | Status |
|---|---|---|---|
| factory-editorial.webp | ImageGen, conceptual woodworking factory with neutral black and restrained task lighting | Home illustration and industries section | Illustrative |
| factory-motion.mp4, factory-motion-mobile.mp4 | Official 2026 founder film, 00:12–00:21, silent industrial footage | In-view hero motion | Short web derivatives |
| overview-poster.webp | Official founder film, timestamp 00:15 | Welcome and resources poster | Still image |
| overview-480.mp4, overview-720.mp4 | Owner-supplied founder film, 09:14, narration present | Requested playback on Home and Resources | Local preview. Publish on approved media destination after reviewing the software frames and model rights. |
| scan-preview.json | Synthetic Scan 0.2.1 results, small and large scenarios | Interactive assessment preview | Synthetic data |
| YouTube | Owner-supplied canonical channel | All website footers, Home, Resources, contact, Organization sameAs | The channel Videos page returned HTTP 200. |

To generate the full film derivatives, run `python _tools/prepare_overview_media.py <official-file> <private-output> --ffmpeg <ffmpeg>`. The original stays untouched. Install the two approved derivatives under `media/lignox/` in the exported static release, outside Git, before promoting the public release. The player inserts its video source after user interaction. Validate `Content-Type: video/mp4`, Range (206), mobile dimensions and narration. The source film is never an input to Git. Retail names, confidential screen content and industrial model publication require a separate release review. The channel link is independent of the media files.
