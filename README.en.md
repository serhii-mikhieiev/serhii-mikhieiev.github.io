# Portfolio Hub · V70

[Deutsch](README.md) · **English**

Interactive engineering portfolio by Serhii Mikhieiev with selected software projects, German and English, four themes, workflow animations and selected technical evidence.

[Portfolio Hub](https://serhii-mikhieiev.github.io/?lang=en) · [Interactive CV](https://serhii-mikhieiev.github.io/lebenslauf.html?lang=en) · [GitHub profile](https://github.com/serhii-mikhieiev)

## Documents

- [Design CV (German)](site/docs/lebenslauf-design-de.pdf)
- [ATS CV (German)](site/docs/lebenslauf-ats-de.pdf)
- [Engineering portfolio (German)](site/docs/portfolio-de.pdf)

## Technical repositories

- [Terminfinder · availability-core](https://github.com/serhii-mikhieiev/availability-core)
- [Belegabgleich · document-reconciliation](https://github.com/serhii-mikhieiev/document-reconciliation)

The technical excerpts have standalone demos and reproducible tests using synthetic data. The portfolio also describes historical development work and the boundaries of its testing.

## Run locally

Python 3.12+, Node.js 22.18+ and Google Chrome are required for the full check. The site itself needs only HTTP and a current browser.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

[Local homepage](http://127.0.0.1:8000/). The `lang` and `project` URL parameters select the language and project.

```sh
python checks/verify_site.py site public-manifest.json
python -m unittest discover -s checks -p test_verify_site.py -v
npm ci --ignore-scripts
npm run check:browser
```

The Chrome test checks layouts, links, images and real video playback. It blocks external network requests and writes results to browser-results/.

## Deployment

The workflow checks pull requests and changes to main. Deployment requires a manual run on main and the SHA-256 of the approved public-manifest.json. Configure Pages to use GitHub Actions.

[Third-party notices](THIRD_PARTY_NOTICES.md)
