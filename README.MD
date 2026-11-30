# README

## Website [cookbook.jq.mk](https://cookbook.jq.mk)

## Quick Start

### Setup hexo

You should have NodeJS and npm installed on your computer.

macOS:

```
brew install npm
```

Linux: [See This](https://stackoverflow.com/questions/39981828/installing-nodejs-and-npm-on-linux)

Windows: [See This](https://www.youtube.com/watch?v=dQw4w9WgXcQ)

Install dependencies (Node 20+)

```
npm install
```

### Create a new recipe

``` bash
$ npx hexo new "菜名"
```

More info: [Writing](https://hexo.io/docs/writing.html)

Edit the MD file in the output.

Copy the structure from [Post模板.md](Post模板.md). Photos go in the folder next to the post (`source/_posts/<菜名>/`, created by `hexo new`) and are referenced by file name: `![成品](xxx.jpg)`. Resized WebP versions are generated at build time; originals are kept as-is.

Raw photos and notes for recipes not written yet can be dropped in [_inbox/](_inbox/README.md) (git-ignored).

The site theme lives in [themes/cookbook](themes/cookbook) (no submodule).

The home page link-preview image is `source/og-cover.jpg`. To change the photos on it, edit and run `node tools/make-og-cover.js` locally (needs macOS Chinese fonts), then commit the result.

### Publish

```
git add .
git commit -m "Recipe: My new Recipe"
git push
```

## Test on local machine

### Run server

``` bash
$ npx hexo server
```

More info: [Server](https://hexo.io/docs/server.html)

### Generate static files

``` bash
$ npx hexo generate
```

More info: [Generating](https://hexo.io/docs/generating.html)

Pushing to `main` builds and deploys automatically via GitHub Actions.
