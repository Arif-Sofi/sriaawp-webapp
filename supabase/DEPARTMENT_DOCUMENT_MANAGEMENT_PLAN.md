# View, rename, and delete department PDFs

Staff should be able to open a PDF from its department folder, correct its name, and remove it when it is no longer needed.

## In scope

- Clicking a PDF’s name opens it in a new browser tab. Keep the separate Download action and the existing staff-only viewing rule.
- Let admins and teachers rename or delete any PDF, regardless of who uploaded it.
- Apply these actions to existing PDFs as well as future uploads.

## Proposed design

- **View.** Link the document name to an authenticated portal URL that opens in a new tab. The server checks the account’s real role and serves the PDF inline from private Storage.
- **Rename.** Update the filename shown in the portal and used for downloads. Keep the `.pdf` extension and leave the stored file and its location in place.
- **Delete.** Ask for confirmation using the filename. Mark the document as being deleted, block new views and downloads, then remove its file through the Storage API before removing its database record. If cleanup is interrupted, staff can retry it from the folder. The department stays protected from deletion until cleanup is complete. [Supabase Storage deletion](https://supabase.com/docs/guides/storage/management/delete-objects)

## Implementation and checks

1. Add a migration that grants rename and coordinated deletion to staff, preserves existing PDF records, and prevents the old upload cleanup rule from deleting a published file independently.
2. Add the private PDF view and the Rename and Delete controls to department folders. Keep the existing Download action.
3. Verify that a teacher can rename and delete a PDF uploaded by another account. Check that the new name persists and is used on download, that canceled deletes leave the PDF intact, and that a completed delete removes both the record and the file.
4. Check that an interrupted delete can be retried and that signed-out users, parents, and students remain blocked from direct PDF links and document changes.
