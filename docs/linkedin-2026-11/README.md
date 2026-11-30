# LinkedIn pictures, 30 November 2026

The six square pictures Stuart posted with the call for testers (ApolloMaths 2.90): cover, Year 1, SATs, GCSE,
light theme, Customise. Made from the real app with test children (Ella, Sam, Jo).

To remake them after the app changes: `cd tests && python3 ../docs/linkedin-2026-11/make_pictures.py` (it imports
`rig.py`, needs Pillow and the Inter font). It writes `raw-*.png`, `caps.json` and the six captioned JPEGs here;
delete the `raw-*.png` and `caps.json` before committing.
