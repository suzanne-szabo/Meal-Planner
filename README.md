# Meal Planner

Run `python -m http.server 3000` here and open http://localhost:3000 or publish the root of this directory with GitHub Pages. No build step.

Choose a day and press Add beside a recipe. Drag a recipe onto any day or use Add. Click a recipe name to view its card and edit the original. Set 1×, 2× or 3× per dish. The planned card and list scale leading quantities, leaving instruction text unchanged. Drag each dish separately to Shopping list or tap Add to list. Drop on Add another dish to append or directly on a dish to replace it. Delete recipes inside their cards. Scheduled copies stay in place. Move groceries by dragging or choosing Move. Grocery deletion and ordering apply to the current week. Exclude hides a combined ingredient for this week across dishes and batch sizes. Restore brings it back. Matching names and units combine. Aisles are estimates. The importer reads schema.org Recipe JSON-LD in accessible pages or saved HTML. Review before saving.

## Optional personal Firebase setup

1. Create a separate Spark project, register a web app, enable Google authentication, authorize your username.github.io domain and create a Firestore database in production mode.
2. The public Firebase web configuration is already set for meal-planner-e97cd. Never include service account keys.
3. Use Connect Google on the hosted page. The initial database read should fail while rules deny access. Copy your UID from Firebase Authentication → Users. Replace the placeholder in firestore.rules and publish those rules in the new project's Firestore console. Connect again. Avoid replacing rules in a shared project.
4. Connect each time you open the app to load the cloud copy and enable writes. First connection seeds an empty account from this browser. Disconnect leaves the local copy. Use a private device. One document stores the whole collection (1 MiB limit). Use one device at a time and reconnect before editing on another device. Concurrent edits can overwrite each other.

## Next design pass

Test recipe capture on favorite sites and refine ingredient grouping. For sites blocking browser access, consider a bookmarklet to copy structured recipe data without a server.

## Shopping list features

- [x] **Mobile shopping mode.** Show the checklist full screen with larger text and generous tap targets. Tap a checkbox to grey out a purchased item, then tap again to restore it. Keep the item in place and preserve the scroll position.
- [x] **Shopping history.** Save a dated copy of each trip, including quantities and checkmarks. Reopen the last trip or an older list and filter to purchased items. Later menu edits should leave saved trips unchanged.
- [x] **Standalone items.** Quickly add an item, optional quantity and category without selecting a recipe. Keep these entries when the meal plan changes.
- [x] **More categories.** Add Miscellaneous, Home and Personal Care alongside the grocery aisles. Allow custom categories and moving items between them.
- [x] **Edit any item.** Tap the item name to change its name, quantity, unit or category without toggling the checkbox or editing the original recipe.
- [x] **Combine duplicates manually.** Select two or more entries that automatic grouping missed, review the combined name, quantity and unit, then confirm a single shopping entry. For example, combine “1 onion” and “2 onions” into “3 onions”.

Choose Shop at the top to open the selected week on your phone. Connect Google before editing to load your saved list. Save trip records the current shopping list and checkmarks without clearing them. History opens the latest trip first. Edited quantities override recipe calculations for the week. Combining items replaces the selected lines with a fixed standalone entry for that week.
