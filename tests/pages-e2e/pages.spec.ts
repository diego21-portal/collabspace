import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';

test.describe('CollabSpace - Pages & Rich Text Editor', () => {
  test(
    'register, login, create nested pages, edit and persist after reload',
    async ({ page, browser }) => {
      const email = `${randomUUID()}@example.test`;
      const password = 'demo-password-12345';

      const rootTitle = 'Project notes';
      const updatedTitle = 'Project notes updated';
      const draftTitle = 'My unsaved draft';
      const childTitle = 'Child notes';

      const editor = page.getByRole('textbox', {
        name: 'Contenido de la página',
        exact: true,
      });

      const titleInput = page.getByLabel('Título de la página', {
        exact: true,
      });

      const saveButton = page.getByRole('button', {
        name: 'Guardar página',
        exact: true,
      });

      // --------------------------------------------------
      // STEP 1: User registration
      // --------------------------------------------------

      await test.step('Register a new user', async () => {
        await page.goto('/workspaces');

        await page.getByRole('button', {
          name: 'Crear una cuenta',
          exact: true,
        }).click();

        await page.getByLabel('Nombre', {
          exact: true,
        }).fill('Editor Demo');

        await page.getByLabel('Correo electrónico').fill(email);

        await page.getByLabel(
          'Contraseña (mínimo 12 caracteres)'
        ).fill(password);

        await page.getByRole('button', {
          name: 'Registrarme',
          exact: true,
        }).click();

        await expect(
          page.getByText('Cuenta creada.')
        ).toBeVisible();
      });

      // --------------------------------------------------
      // STEP 2: User authentication
      // --------------------------------------------------

      await test.step('Authenticate the registered user', async () => {
        await page.getByLabel('Correo electrónico').fill(email);

        await page.getByLabel(
          'Contraseña (mínimo 12 caracteres)'
        ).fill(password);

        await page.getByRole('button', {
          name: 'Iniciar sesión',
          exact: true,
        }).click();

        await expect(
          page.getByLabel('Nombre del espacio')
        ).toBeVisible();
      });

      // --------------------------------------------------
      // STEP 3: Workspace creation
      // --------------------------------------------------

      await test.step('Create and open a workspace', async () => {
        await page.getByLabel('Nombre del espacio')
          .fill('E2E Engineering');

        await page.getByRole('button', {
          name: 'Crear espacio',
          exact: true,
        }).click();

        const openWorkspace = page.getByRole('link', {
          name: 'Abrir páginas',
          exact: true,
        });

        await expect(openWorkspace).toBeVisible();

        await openWorkspace.click();

        await expect(page).toHaveURL(
          /\/workspaces\/[^/]+\/?$/
        );

        await expect(
          page.getByLabel('Nueva página')
        ).toBeVisible();
      });

      // --------------------------------------------------
      // STEP 4: Root page creation
      // --------------------------------------------------

      await test.step('Create a root document', async () => {
        await page.getByLabel('Nueva página').fill(rootTitle);

        await page.getByRole('button', {
          name: 'Crear página',
          exact: true,
        }).click();

        await expect(titleInput).toHaveValue(rootTitle);
        await expect(editor).toBeVisible();

        await expect(
          page.getByText('Revisión 1', { exact: true })
        ).toBeVisible();
      });

      // --------------------------------------------------
      // STEP 5: Rich text editor
      // --------------------------------------------------

      await test.step('Insert a heading and save the document', async () => {
        await editor.click();
        await editor.press('/');

        const headingOption = page.getByRole('button', {
          name: 'Título 2 Subsección',
          exact: true,
        });

        await expect(headingOption).toBeVisible();
        await headingOption.click();

        await editor.pressSequentially('Architecture', {
          delay: 10,
        });

        await expect(
          editor.locator('h2')
        ).toHaveText('Architecture');

        await expect(saveButton).toBeEnabled();

        await saveButton.click();

        await expect(
          page.getByText('Revisión 2', { exact: true })
        ).toBeVisible();

        await expect(
          page.getByText('Guardado', { exact: true })
        ).toBeVisible();
      });

      // --------------------------------------------------
      // STEP 6: Document persistence
      // --------------------------------------------------

      await test.step('Verify persistence after reloading', async () => {
        await page.reload();

        await page.getByRole('button', {
          name: rootTitle,
          exact: true,
        }).click();

        await expect(titleInput).toHaveValue(rootTitle);

        await expect(
          editor.locator('h2')
        ).toHaveText('Architecture');

        await expect(
          page.getByText('Revisión 2', { exact: true })
        ).toBeVisible();
      });

      // --------------------------------------------------
      // STEP 7: Optimistic concurrency control
      // --------------------------------------------------

      await test.step('Reject stale document updates without losing drafts', async () => {
        const secondTab = await page.context().newPage();

        try {
          await secondTab.goto(page.url());

          await secondTab.getByRole('button', {
            name: rootTitle,
            exact: true,
          }).click();

          await expect(
            secondTab.getByText('Revisión 2', {
              exact: true,
            })
          ).toBeVisible();

          // First tab updates the document.

          await titleInput.fill(updatedTitle);
          await saveButton.click();

          await expect(
            page.getByText('Revisión 3', { exact: true })
          ).toBeVisible();

          // Second tab attempts to save an outdated revision.

          const secondTitle = secondTab.getByLabel(
            'Título de la página',
            { exact: true }
          );

          await secondTitle.fill(draftTitle);

          const conflictResponse = secondTab.waitForResponse(
            (response) => {
              const pathname = new URL(response.url()).pathname;

              return (
                response.request().method() === 'PATCH' &&
                /\/api\/workspaces\/[^/]+\/pages\/[^/]+$/.test(
                  pathname
                )
              );
            }
          );

          await secondTab.getByRole('button', {
            name: 'Guardar página',
            exact: true,
          }).click();

          // Verify the actual backend response.

          const response = await conflictResponse;

          expect(response.status()).toBe(409);

          // Avoid collisions with Next.js route announcer.

          const conflictAlert = secondTab
            .getByRole('main')
            .getByRole('alert')
            .filter({
              hasText: /otra sesión/i,
            });

          await expect(conflictAlert).toBeVisible();

          // The unsaved draft must remain intact.

          await expect(secondTitle).toHaveValue(draftTitle);

          await expect(
            secondTab.getByText('Revisión 2', {
              exact: true,
            })
          ).toBeVisible();

          await expect(
            secondTab.getByText('Cambios sin guardar', {
              exact: true,
            })
          ).toBeVisible();

        } finally {
          await secondTab.close();
        }
      });

      // --------------------------------------------------
      // STEP 8: Verify that the persisted version is intact
      // --------------------------------------------------

      await test.step('Verify the rejected update did not overwrite the saved document', async () => {
        await page.reload();

        await page.getByRole('button', {
          name: updatedTitle,
          exact: true,
        }).click();

        await expect(titleInput).toHaveValue(updatedTitle);

        await expect(
          page.getByText('Revisión 3', { exact: true })
        ).toBeVisible();

        await expect(
          editor.locator('h2')
        ).toHaveText('Architecture');
      });

      // --------------------------------------------------
      // STEP 9: Nested page creation
      // --------------------------------------------------

      await test.step('Create a nested child document', async () => {
        await page.getByLabel('Nueva página').fill(childTitle);

        const parentOption = page.getByRole('option', {
          name: updatedTitle,
          exact: true,
        });

        const parentId = await parentOption.getAttribute('value');

        if (!parentId) {
          throw new Error(
            'The parent document identifier could not be resolved.'
          );
        }

        await page.getByLabel('Ubicación').selectOption(parentId);

        await expect(
          page.getByLabel('Ubicación')
        ).toHaveValue(parentId);

        await page.getByRole('button', {
          name: 'Crear página',
          exact: true,
        }).click();

        await expect(
          page.getByRole('button', {
            name: childTitle,
            exact: true,
          })
        ).toBeVisible();

        await expect(titleInput).toHaveValue(childTitle);

        await expect(
          page.getByText('Revisión 1', { exact: true })
        ).toBeVisible();

        // The parent must not be deletable while it has children.

        await page.getByRole('button', {
          name: updatedTitle,
          exact: true,
        }).click();

        await expect(
          page.getByRole('button', {
            name: 'Eliminar página',
            exact: true,
          })
        ).toBeDisabled();
      });

      // --------------------------------------------------
      // STEP 10: Unauthorized access
      // --------------------------------------------------

      await test.step('Prevent unauthenticated document access', async () => {
        const stranger = await browser.newContext();

        try {
          const other = await stranger.newPage();

          await other.goto(page.url());

          const unauthorizedAlert = other
            .getByRole('main')
            .getByRole('alert')
            .filter({
              hasText: /sesión/i,
            });

          await expect(unauthorizedAlert).toBeVisible();

          await expect(
            other.getByRole('textbox', {
              name: 'Contenido de la página',
              exact: true,
            })
          ).toHaveCount(0);

          await expect(
            other.getByRole('button', {
              name: childTitle,
              exact: true,
            })
          ).toHaveCount(0);

        } finally {
          await stranger.close();
        }
      });
    }
  );
});
