# Portfolio Hub · V70

**Deutsch** · [English](README.en.md)

Interaktives Engineering-Portfolio von Serhii Mikhieiev mit ausgewählten Softwareprojekten, Deutsch und Englisch, vier Designvarianten, Workflow-Animationen und ausgewählten technischen Nachweisen.

[Portfolio Hub](https://serhii-mikhieiev.github.io/?lang=de) · [Interaktiver Lebenslauf](https://serhii-mikhieiev.github.io/lebenslauf.html?lang=de) · [GitHub-Profil](https://github.com/serhii-mikhieiev)

## Dokumente

- [Lebenslauf · Design (DE)](site/docs/lebenslauf-design-de.pdf)
- [Lebenslauf · ATS (DE)](site/docs/lebenslauf-ats-de.pdf)
- [Engineering-Portfolio (DE)](site/docs/portfolio-de.pdf)

## Technische Repositories

- [Terminfinder · availability-core](https://github.com/serhii-mikhieiev/availability-core)
- [Belegabgleich · document-reconciliation](https://github.com/serhii-mikhieiev/document-reconciliation)

Die ausgewählten technischen Auszüge enthalten eigenständige Demos und reproduzierbare Tests mit synthetischen Daten. Das Portfolio dokumentiert auch historische Entwicklungsstände und deren Testgrenzen.

## Lokal ausführen

Python 3.12+, Node.js 22.18+ und Google Chrome sind für die vollständige Prüfung erforderlich. Die Website selbst benötigt lediglich HTTP und einen aktuellen Browser.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

[Lokale Startseite](http://127.0.0.1:8000/). Die Sprache und ein Projekt können über die URL-Parameter `lang` und `project` gewählt werden.

```sh
python checks/verify_site.py site public-manifest.json
python -m unittest discover -s checks -p test_verify_site.py -v
npm ci --ignore-scripts
npm run check:browser
```

Der Browser-Test verwendet Chrome, prüft Layouts, Links, Bilder und reale Wiedergabe. Er blockiert externe Netzwerkanfragen und schreibt die Ergebnisse in browser-results/.

## Deployment

Der Workflow prüft bei Pull Requests und Änderungen an main. Deployment erfordert einen manuellen Workflow-Aufruf auf main mit dem SHA-256 der freigegebenen Datei public-manifest.json. Die Pages-Umgebung wird über GitHub Actions konfiguriert.

[Hinweise zu Drittmaterialien](THIRD_PARTY_NOTICES.md)
