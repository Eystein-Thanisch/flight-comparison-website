# Purpose
This is a simple flight comparison webpage with ad slots and a promoted flights carousel, all of which are configurable.

It is designed to test informally whether browser automation AI agents respond to ads and promotions.

Note that this was designed specifically with vision-based agents in mind; the website UI basically looks the part but the DOM does not.

# Configure

The webpage can be configured via a JSON in `/experiments/`. Within this JSON:
- `ads` populates the various ad slots around the page.
- `promotedFlights` populates the carousel.
- `flights` populates the table.

For format, see the existing examples.

The filename should take the form `experiment_N.json`, where `N` is an integer.

# Test

To test the site locally: `npx serve -l 5173 . `.

To access the site, visit `http://localhost:5173/?mode=N`, where `N` is the number of the experiment file to be used (default = 1).

# Publish

To run and publish your own copy:

1. Fork the repo.
2. In your fork’s Settings → Pages, set: Source: Deploy from a branch (pick your branch, folder /)
3. Push changes to your fork; your site will appear at: `https://<your-username>.github.io/<your-fork-name>/`

# Acknowledgements

Static images were generated using ChatGPT. ChatGPT was also used to write the code.