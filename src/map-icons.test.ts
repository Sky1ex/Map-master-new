// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { selectedVacancyPin, userPin, vacancyPin } from './map-icons';

describe('map pointer icons', () => {
  it('anchors the pointed tip to the map coordinate', () => {
    for (const icon of [vacancyPin, selectedVacancyPin, userPin]) {
      expect(icon.options.iconSize).toEqual([40, 52]);
      expect(icon.options.iconAnchor).toEqual([20, 50]);
      expect(icon.options.tooltipAnchor).toEqual([0, -46]);
      expect(icon.createIcon().querySelector('svg')).not.toBeNull();
    }
  });

  it('distinguishes the user, vacancies and the selected vacancy', () => {
    expect(userPin.createIcon().classList.contains('map-pin--user')).toBe(true);
    expect(vacancyPin.createIcon().classList.contains('map-pin--vacancy')).toBe(true);
    expect(vacancyPin.createIcon().classList.contains('map-pin--selected')).toBe(false);
    expect(selectedVacancyPin.createIcon().classList.contains('map-pin--selected')).toBe(true);
  });
});
