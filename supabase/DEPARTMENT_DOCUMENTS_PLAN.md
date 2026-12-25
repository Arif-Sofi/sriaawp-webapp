# Department Documents

Give school staff a way to upload a PDF inside a department, find it after refreshing the page, and download it from the portal. The existing Departments Hub is the starting point.

## In scope

- Open an existing department from the Departments Hub.
- Let admins and teachers upload PDFs to any department. Keep the file in private Supabase Storage and link its details to the department in PostgreSQL.
- Give only admins and teachers access to the Department Documents page, its navigation tab, its folder views, and PDF downloads. The file list persists after refreshing.
- Keep Department Documents and Student Affairs as separate features. This checkpoint covers Department Documents.

## Proposed design

An admin or teacher opens the Department Documents tab, chooses a department folder, and uploads a PDF. The portal lists the uploaded filename and offers a download. A second staff account sees the same file after refreshing. A parent or student does not see the tab and cannot open the page by entering its URL.

- Store file bytes in a private bucket. Keep the department ID, file location, display filename, uploader, and upload time in the database. Using the department ID keeps the file linked when the department is renamed.
- Check the real role in `public.users` on the server before rendering the page or any folder. Use the same role to control navigation visibility across the portal, including navigation links on demo screens. Enforce staff access separately on document records and stored files.
- Validate the file type and size, show upload progress or a pending state, and display failures clearly. Make the file visible once both the storage upload and its database record have succeeded. Clean up incomplete uploads or make them safe to retry.
- Block department deletion while it contains documents. The first version covers upload, list, and download. Document replacement, deletion, and AI indexing can be planned separately.

## Implementation steps

1. Add and run a Supabase migration for document records, a private bucket, and staff access rules. The upload limit is 10 MB. Check that existing departments and their permissions still work.
2. Restrict `/documents`, its folder routes, and links to them to admins and teachers. Make the existing department cards open a folder view with a PDF upload control, a saved file list, and a download action. Keep the existing portal styling.
3. Check the complete flow with admin, teacher, and non-staff accounts. Check the database and storage permissions directly, in addition to checking what each account sees in the portal.

## Ready when

- An admin and a teacher can each upload a PDF into any existing department and download it after refreshing. A department rename leaves its files accessible.
- A parent or student sees no Department Documents tab or link and is denied when opening the page or any folder URL directly. A signed-out visitor is sent to sign-in. Neither can access document records or downloads, even with a known file path.
- Invalid files and failed uploads show a useful error and leave no downloadable partial entry. Deleting a department with documents is blocked with an explanation.
