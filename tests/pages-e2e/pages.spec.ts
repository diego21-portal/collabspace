import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';

test.describe('CollabSpace - Pages & Rich Text Editor', () => {
  test('register, login, create nested pages, edit and persist after reload', async ({ page, browser }) => {
    const email = `${randomUUID()}@example.test`;
    const password = 'demo-password-12345';
    const workspaceName = 'E2E Engineering';
    const rootTitle = 'Project notes';
    const updatedTitle = 'Project notes updated';
    const draftTitle = 'My unsaved draft';
    const childTitle = 'Child notes';

    const editor = page.getByRole('textbox', { name: 'Contenido de la página', exact: true });
    const title = page.getByLabel('Título de la página', { exact: true });
    const save = page.getByRole('button', { name: 'Guardar página', exact: true });
    const revision = (n: number) => page.getByText(`Revisión ${n}`, { exact: true });

    await test.step('Register and authenticate', async () => {
      await page.goto('/workspaces');

      await page.getByRole('button', {
        name: 'Crear una cuenta'
      }).click();

      await page.getByLabel('Nombre', {
        exact: true
      }).fill('Editor Demo');

      await page.getByLabel('Correo electrónico').fill(email);

      await page.getByLabel(
        'Contraseña (mínimo 12 caracteres)'
      ).fill(password);

      // Register and verify the actual HTTP response.
      const [registerResponse] = await Promise.all([
        page.waitForResponse(
          response =>
            response.request().method() === 'POST' &&
            new URL(response.url()).pathname === '/api/auth/register',
          { timeout: 20_000 }
        ),

        page.getByRole('button', {
          name: 'Registrarme',
          exact: true
        }).click()
      ]);

      expect(
        registerResponse.status(),
        `Registration response: ${await registerResponse.text()}`
      ).toBe(201);

      await expect(
        page.getByText('Cuenta creada.')
      ).toBeVisible();

      await page.getByLabel('Correo electrónico').fill(email);

      await page.getByLabel(
        'Contraseña (mínimo 12 caracteres)'
      ).fill(password);

      // Synchronize login with the actual HTTP response.
      const [loginResponse] = await Promise.all([
        page.waitForResponse(
          response =>
            response.request().method() === 'POST' &&
            new URL(response.url()).pathname === '/api/auth/login',
          { timeout: 20_000 }
        ),

        page.getByRole('button', {
          name: 'Iniciar sesión',
          exact: true
        }).click()
      ]);

      expect(
        loginResponse.status(),
        `Login response: ${await loginResponse.text()}`
      ).toBe(200);

      // Wait for the authenticated dashboard.
      await expect(
        page.getByRole('heading', {
          name: 'Hola, Editor Demo.',
          exact: true
        })
      ).toBeVisible({ timeout: 15_000 });

      await expect(
        page.getByLabel('Nombre del espacio', {
          exact: true
        })
      ).toBeVisible();
    });

    await test.step('Create and open a workspace', async () => {
      await page.getByLabel('Nombre del espacio').fill(workspaceName);

      // Register the response listener before submitting the form.
      const [response] = await Promise.all([
        page.waitForResponse(
          response =>
            response.request().method() === 'POST' &&
            new URL(response.url()).pathname === '/api/workspaces',
          { timeout: 15_000 }
        ),

        page.getByRole('button', {
          name: 'Crear espacio',
          exact: true
        }).click()
      ]);

      // Verify the backend response and report its body if it fails.
      expect(
        response.status(),
        `Workspace creation response: ${await response.text()}`
      ).toBe(201);

      // Verify the success notification.
      await expect(
        page.getByRole('status').filter({
          hasText: 'Espacio creado correctamente.'
        })
      ).toBeVisible();

      // Locate the newly created workspace.
      const workspace = page.getByRole('article').filter({
        has: page.getByRole('heading', {
          name: workspaceName,
          exact: true
        })
      });

      await expect(workspace).toBeVisible();

      const openWorkspace = workspace.getByRole('link', {
        name: /^Abrir páginas/
      });

      await expect(openWorkspace).toBeVisible();

      await openWorkspace.click();

      await expect(page).toHaveURL(/\/workspaces\/[^/]+\/?$/);

      await expect(
        page.getByLabel('Nueva página')
      ).toBeVisible();
    });

    await test.step('Create, edit and persist a root document', async () => {
      await page.getByLabel('Nueva página').fill(rootTitle);
      await page.getByRole('button', {
        name: 'Crear página',
        exact: true,
      }).click();
      await expect(title).toHaveValue(rootTitle);
      await expect(editor).toBeVisible();
      await expect(editor).toBeEditable();
      await expect(revision(1)).toBeVisible();
      // Open the slash-command menu.
      await editor.click();
      await editor.press('/');
      const headingOption = page.getByRole('button', {
        name: /^Título 2\s*Subsección$/,
      });
      await expect(headingOption).toBeVisible();
      await headingOption.click();
      // Wait for the actual heading to exist.
      const heading = editor.locator('h2');
      await expect(heading).toHaveCount(1);
      await expect(heading).toBeVisible();
      // Verify that Tiptap has restored the editor focus.
      await expect(editor).toBeFocused();
      // Verify that the cursor is inside the heading.
      await expect.poll(async () => {
        return heading.evaluate(element => {
          const selection = window.getSelection();
          return Boolean(
            selection &&
            selection.isCollapsed &&
            selection.anchorNode &&
            element.contains(selection.anchorNode)
          );
        });
      }).toBe(true);
      // Insert text into the currently selected heading.
      await page.keyboard.insertText('Architecture');
      // Verify the content BEFORE saving.
      await expect(heading).toHaveText('Architecture');
      await expect(save).toBeEnabled();
      // Verify the actual HTTP request and response.
      const [response] = await Promise.all([
        page.waitForResponse(response =>
          response.request().method() === 'PATCH' &&
          /\/api\/workspaces\/[^/]+\/pages\/[^/]+$/.test(
            new URL(response.url()).pathname
          )
        ),
        save.click(),
      ]);
      expect(response.status()).toBe(200);
      const payload = response.request().postDataJSON();
      expect(payload.content.content[0]).toMatchObject({
        type: 'heading',
        attrs: {
          level: 2,
        },
        content: [
          {
            type: 'text',
            text: 'Architecture',
          },
        ],
      });
      await expect(revision(2)).toBeVisible();
      await expect(heading).toHaveText('Architecture');
      // Verify persistence after reloading.
      await page.reload();
      await page.getByRole('button', {
        name: rootTitle,
        exact: true,
      }).click();
      await expect(editor.locator('h2')).toHaveText('Architecture');
      await expect(revision(2)).toBeVisible();
    });

    await test.step('Reject stale updates and preserve the draft', async () => {
      const secondTab = await page.context().newPage();
      try {
        await secondTab.goto(page.url());
        await secondTab.getByRole('button', { name: rootTitle, exact: true }).click();
        await expect(secondTab.getByText('Revisión 2', { exact: true })).toBeVisible();
        await title.fill(updatedTitle);
        await save.click();
        await expect(revision(3)).toBeVisible();
        const secondTitle = secondTab.getByLabel('Título de la página');
        await secondTitle.fill(draftTitle);
        const [response] = await Promise.all([
          secondTab.waitForResponse(response =>
            response.request().method() === 'PATCH' &&
            /\/api\/workspaces\/[^/]+\/pages\/[^/]+$/.test(new URL(response.url()).pathname),
          ),
          secondTab.getByRole('button', { name: 'Guardar página' }).click(),
        ]);
        expect(response.status()).toBe(409);
        await expect(secondTab.getByRole('alert').filter({ hasText: /otra sesión/i })).toBeVisible();
        await expect(secondTitle).toHaveValue(draftTitle);
        await expect(secondTab.getByText('Revisión 2', { exact: true })).toBeVisible();
        await expect(secondTab.getByText('Cambios sin guardar', { exact: true })).toBeVisible();
      } finally {
        await secondTab.close();
      }
      await page.reload();
      await page.getByRole('button', { name: updatedTitle, exact: true }).click();
      await expect(title).toHaveValue(updatedTitle);
      await expect(revision(3)).toBeVisible();
      await expect(editor.locator('h2')).toHaveText('Architecture');
    });

    await test.step('Create a child page and protect its parent', async () => {
      await page.getByLabel('Nueva página').fill(childTitle);
      const location = page.getByLabel('Ubicación');
      const parent = location.getByRole('option', { name: updatedTitle, exact: true });
      const parentId = await parent.getAttribute('value');
      if (!parentId) throw new Error('Parent page identifier not found');
      await location.selectOption(parentId);
      await expect(location).toHaveValue(parentId);
      await page.getByRole('button', { name: 'Crear página' }).click();
      await expect(page.getByRole('button', { name: childTitle, exact: true })).toBeVisible();
      await expect(title).toHaveValue(childTitle);
      await page.getByRole('button', { name: updatedTitle, exact: true }).click();
      await expect(title).toHaveValue(updatedTitle);
      await expect(page.getByRole('button', { name: 'Eliminar página', exact: true })).toBeDisabled();
    });

    await test.step('Reject unauthenticated access', async () => {
      const stranger = await browser.newContext();
      try {
        const other = await stranger.newPage();
        await other.goto(page.url());
        await expect(other.getByRole('alert').filter({ hasText: /sesión/i })).toBeVisible();
        await expect(other.getByRole('textbox', { name: 'Contenido de la página' })).toHaveCount(0);
        await expect(other.getByRole('button', { name: childTitle, exact: true })).toHaveCount(0);
      } finally {
        await stranger.close();
      }
    });
  });
});
