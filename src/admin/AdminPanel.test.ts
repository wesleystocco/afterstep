import { confirmMatches, missingUpdates } from './AdminPanel';

describe('confirmMatches', () => {
  it('requires the exact e-mail, ignoring case and surrounding spaces', () => {
    expect(confirmMatches(' Ana@Teste.com ', 'ana@teste.com')).toBe(true);
    expect(confirmMatches('ana@teste', 'ana@teste.com')).toBe(false);
    expect(confirmMatches('', 'ana@teste.com')).toBe(false);
  });
});

describe('missingUpdates', () => {
  it('names the SQL files behind the parts the server does not have yet', () => {
    expect(missingUpdates(['meal_entries', 'foods'])).toEqual(['0005_nutrition.sql', '0006_foods_taco.sql']);
    expect(missingUpdates(['profiles'])).toEqual(['0005_nutrition.sql', '0007_plan_profile.sql', '0008_goal_preferences.sql']);
    expect(missingUpdates([])).toEqual([]);
  });
});
