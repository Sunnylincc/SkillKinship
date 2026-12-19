# SkillKinship

**Find related AI agent skills and see where their instructions diverge.** One offline HTML file. No installation, server, model or API key.

[Download ZIP](https://github.com/Sunnylincc/SkillKinship/archive/refs/heads/main.zip) · [Single HTML file](SkillKinship.html) · [MIT license](LICENSE)

![SkillKinship showing four groups of related skills and a comparison between local summarization and external sharing](preview.jpg)

## Start in seconds

1. Download the ZIP, extract it and double-click **SkillKinship.html**. Alternatively, open the single file on GitHub and select **Download raw file**. Use a current desktop browser.
2. Explore the 16 fictional skills in the demo. Select **Paper digest** and **Paper sync** to see how a small wording change introduces external sharing.
3. Choose **Open folder** to find SKILL.md files inside one local collection, or **Open files** to compare individual Markdown files. For two versions of the same skill, put their folders under one parent and select that parent.

## Read the map

- **Network** shows links at or above the threshold. Connected groups share a color. Isolated skills are gray. Positions are schematic. Click a node to see its closest match even if the pair falls below the threshold.
- **Matrix** shows every pair, including weak matches. Numbers are percentages. Select a cell to compare its row with its column. Changing the threshold regroups rows without changing the scores.
- **Compare skills** shows distinct lines added or removed from A to B. Swap reverses the direction. Review signals highlight changed English and Chinese mentions of domains, sharing, shell tools, sensitive settings, persistent instructions or bundled resources. Permission wording is also compared by direction: restricted, conditional, permissive, mixed or mention only. For example, changing “Never upload files” to “Always upload files” is potentially relaxed; swapping A and B is potentially tightened. Missing or mixed wording is marked for review, not treated as a permission grant.
- **Export JSON** saves file labels, group membership, the threshold and pairwise counts and scores. IDs start at zero. The matrix labels start at one.

## How similarity works

After stripping a simple opening YAML header, the app normalizes Unicode and case and builds a set of consecutive word pairs. A single token counts as one feature. Han characters are treated as individual tokens. The score is the Jaccard similarity of the two sets. For example, “read local files” and “read local notes” share one of three unique pairs, giving 33%.

Groups are connected components. A can connect to B and B to C even when A and C share little. No parent, original author or direction of copying is inferred. Repeated boilerplate can inflate scores. Paraphrases may score low. Line comparisons ignore duplicate lines, order and outer whitespace.

## Privacy and scope

The app reads only selected Markdown manifests locally. It does not execute Markdown, fetch URLs, inspect scripts or read referenced resources. The review signals include header text and can match examples. Direction is based on clause-level keyword heuristics, not natural-language policy interpretation. It can miss negation, conditions, exceptions, scope, paraphrases, and changes within the same category. It does not prove access, intent or safety. For a separate review of the full package, see [AgentImmune](https://github.com/Sunnylincc/AgentImmune).

Use 2–60 UTF-8 files, up to 128 KiB each and 1–10,000 tokens per body. Folder mode uses parent directory names as labels. Duplicate labels receive numeric suffixes. The app does not persist imported content. File labels in exported reports and text on screen may be sensitive.

## Development

Edit the single HTML file and reload it in a browser. Run the scoring, grouping, bilingual review-signal and permission-direction tests with Node.js 22+ using `node --test`. Node.js is only needed for development.
