# Connect Departments to Supabase

Your first checkpoint established real login and private profiles. This checkpoint adds a shared department directory: all signed-in accounts can read it, and only admins can create, edit, or delete departments.

## 1. Assign the first admin

1. Open `supabase/setup/assign_first_admin.sql` in your editor.
2. Copy the entire file into **Supabase → SQL Editor → New query** and click **Run**.
3. The result should show `muhammadarifhakimi@graduate.utm.my` and `admin`.

This script only updates that confirmed account. If it reports that the account was not found, check **Authentication → Users** and confirm the email before retrying. You can safely rerun this assignment for the same account.

An admin is an application role stored in `public.users`. It does not give someone Supabase dashboard access. The app's publishable key cannot assign this role, which is why this first assignment runs from your project-owner SQL Editor.

## 2. Create the department table

1. Open `supabase/migrations/202612220002_departments.sql`.
2. Paste the entire file into a **new** SQL Editor query and click **Run**.
3. Expect success. In **Table Editor**, find `public.departments`.

Run the migration only once. If a table with that name already exists, stop and share the error. Do not delete it. The migration adds no sample departments; you will create your first one using the app.

The table contains a generated UUID, a name, a description, and a creation date. Department names are required and unique regardless of capitalization. RLS checks the caller's real role in `public.users` for each write. Only name and description can be supplied or edited by the app.

## 3. Use your admin account

1. Start the app with `pnpm.cmd dev`, or restart it if it was already running.
2. Sign in at `http://localhost:3000/login` with your selected admin email.
3. Refresh **My school profile**. The role should now read **Admin**. This comes from the database, so no role selector is needed.
4. Click **Open Departments**, or visit `http://localhost:3000/documents`.
5. Click **Add department** and enter:
   - Name: `Student Affairs`
   - Description: `Student registration and general welfare`
6. Save, then refresh. The department should remain.
7. Click **Edit**, change the description, save, and refresh again.
8. Create a department named `Temporary Test`, then delete that temporary department. Confirm the other department remains.

The Departments page now uses Supabase. Document uploads are not connected yet; the old simulated document screen remains in the source for the next implementation step. Other portal screens still use demo data. Changes made to department folders in the old demo are not imported automatically.

## 4. Check permissions

1. Sign into your second, non-admin account in a private browser window.
2. Open `/documents`. The same saved departments should be visible, without Add, Edit, or Delete controls.
3. In SQL Editor, run the entire `supabase/tests/department_access.sql` file.
4. Expect **PASS**. It checks admin CRUD, non-admin read-only access, blocked self-promotion, signed-out denial, duplicate names, and blank names. All test records and edits are rolled back.

Hidden buttons alone do not enforce access: the database policies must block unauthorized requests too. This test checks the database permissions directly.

Do not rerun the original user-foundation migration. The existing profile privacy test remains valid and can be rerun separately if needed.

## When to stop and ask for help

- If the SQL reports an error, copy the exact error message.
- If the role still reads Student, check that the admin assignment returned the correct email and refresh `/account`.
- If the Departments page cannot load, check that the second migration succeeded and that the dev server has the `.env.local` configuration.
- If there are no admin controls, confirm you are signed in with the admin account; the demo role switcher does not change your database role.

Once the app checks and SQL permission test pass, the next checkpoint is document uploads with Supabase Storage and document metadata linked to department IDs.
