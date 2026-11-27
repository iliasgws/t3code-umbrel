# Release procedure

1. Create the GitHub repository `t3code-umbrel`.
2. Push the `main` branch.
3. Run the `Build and publish` workflow, or push `v0.1.13-umbrel.1`.
4. Inspect the pushed image manifest:

   ```sh
   docker buildx imagetools inspect ghcr.io/<owner>/t3code:0.1.13-umbrel.1
   ```

5. Confirm that the manifest contains `linux/amd64`.
6. Replace the image reference in `code-umbrel-t3code/docker-compose.yml` with the
   published tag and manifest-list digest.
7. Run the Umbrel package linter and an Umbrel installation test.

Make the GHCR package public before installation. Do not submit the package with
a tag-only image reference.
