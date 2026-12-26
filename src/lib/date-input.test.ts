import { expect, it } from 'vitest'
import { parseDate, parseTime } from './date-input'

it.each([
  ['5/1/2027', '2027-01-05'],
  ['05-01-2027', '2027-01-05'],
  ['05012027', '2027-01-05'],
  ['2027-01-05', '2027-01-05'],
  ['29/02/2028', '2028-02-29'],
  ['29/02/2027', null],
  ['5/1', null],
])('reads the date %s', (text, date) => expect(parseDate(text)).toBe(date))

it.each([
  ['9', '09:00'],
  ['9h', '09:00'],
  ['9h30', '09:30'],
  ['0930', '09:30'],
  ['14:05', '14:05'],
  ['24:00', null],
  ['9:75', null],
])('reads the time %s', (text, time) => expect(parseTime(text)).toBe(time))
