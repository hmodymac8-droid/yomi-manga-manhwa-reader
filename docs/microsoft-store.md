# Yomi on the Microsoft Store

The Store version is the same app as the Windows installer, packaged as MSIX. The Store signs it, so no certificate is
needed, and the Store updates it (Yomi's own updater stays off there: Settings → Updates says so).

## 1. Partner Center (once)

1. Make a developer account at <https://partner.microsoft.com/dashboard> (free for individuals; Microsoft checks your ID).
2. **Apps and games → New product → MSIX or PWA app**, and reserve the name (for example "Yomi" or "Yomi Manga Reader").
3. Open the app → **Product management → Product identity**. Copy three values into a file `store.json` next to
   `package.json` (it stays on this PC: it is in .gitignore):

   ```json
   {
     "identityName": "Package/Identity/Name",
     "publisher": "Package/Identity/Publisher (starts with CN=)",
     "publisherDisplayName": "Package/Properties/PublisherDisplayName"
   }
   ```

## 2. Make the packages

```
npm run build:store
```

This makes two files in `dist/`: `Yomi-Store-<version>-x64.appx` (Intel/AMD PCs) and `Yomi-Store-<version>-arm64.appx`
(ARM PCs). Without `store.json` it makes test packages the Store would refuse.

## 3. The submission

- **Packages**: upload both .appx files.
- **Properties**: category Books & Reference. A **privacy policy link** is required (Yomi goes online and has optional
  accounts).
- **Age ratings**: fill in the questionnaire.
- **Store listing**: description, at least one screenshot (1366×768 or larger), search terms.
- **Pricing**: free or paid.

Review takes from a day to a few days.

## Things to know

- **Content rules**: Microsoft refuses apps that help get copyrighted content without permission. Keep the listing
  neutral ("a reader for the websites you choose"), with no manga covers or titles in the screenshots.
- **Data**: the Store version keeps its library apart from the installer version's (Windows gives each Store app its own
  folder). Someone moving from the installer version can close Yomi and copy `%APPDATA%\manga-reader` into
  `%LOCALAPPDATA%\Packages\<the Store app's folder>\LocalCache\Roaming\manga-reader`.
- **New versions**: raise the version in package.json, `npm run build:store`, and upload the new packages in a new
  submission.
