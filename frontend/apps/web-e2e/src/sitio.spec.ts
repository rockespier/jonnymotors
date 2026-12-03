import { expect, test } from '@playwright/test';

test('la portada en español muestra el hero y el CTA', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/es$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Planchado, pintura y mecánica');
  await expect(page.getByRole('link', { name: 'Agendar inspección' })).toBeVisible();
  await expect(page).toHaveTitle(/Jonny Motors/);
});

test('cambia a inglés conservando la ruta', async ({ page }) => {
  await page.goto('/es/marcas/bmw');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Taller BMW en Lima');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/marcas\/bmw$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('BMW repair in Lima');
});

test('el formulario de cita valida los campos obligatorios', async ({ page }) => {
  await page.goto('/es#cita', { waitUntil: 'networkidle' }); // esperar la hidratación
  await page.getByRole('button', { name: 'Solicitar cita' }).click();
  await expect(page.getByText('Este campo es obligatorio.').first()).toBeVisible();
});

/** Requiere la API corriendo (BASE de environment.ts) con la BD sembrada. Crea una cita real de prueba. */
test('reserva una cita de inspección de punta a punta @api', async ({ page }) => {
  test.skip(!process.env['E2E_API'], 'Definir E2E_API=1 con la API levantada');
  await page.goto('/es#cita', { waitUntil: 'networkidle' }); // esperar la hidratación
  // Próximo martes: siempre laborable en el horario por defecto
  const d = new Date();
  d.setDate(d.getDate() + ((9 - d.getDay()) % 7 || 7));
  const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(d);
  await page.getByLabel('Fecha').fill(fecha);
  const hora = page.locator('#cita fieldset').filter({ hasText: 'Hora' }).locator('label').first();
  await expect(hora).toBeVisible();
  await hora.click();
  await page.getByLabel('Nombre y apellido').fill('Prueba E2E');
  await page.getByLabel('Celular').fill('999 888 777');
  await page.getByLabel('Correo').fill('e2e@example.com');
  await page.getByRole('button', { name: 'Solicitar cita' }).click();
  await expect(page.getByRole('status')).toContainText('Solicitud recibida');
});

test('cada servicio tiene su página y se enlaza desde la portada', async ({ page }) => {
  await page.goto('/es/servicios/mecanica');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mecánica automotriz en Lima');
  await expect(page).toHaveTitle(/Mecánica automotriz multimarca en Lima/);
  await page.getByRole('link', { name: 'Diagnóstico', exact: true }).first().click();
  await expect(page).toHaveURL(/\/es\/servicios\/diagnostico$/);
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Computer diagnostics in Lima');
});
