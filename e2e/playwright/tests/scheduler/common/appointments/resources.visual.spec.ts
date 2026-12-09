import { expect, onlyTheme, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import Scheduler from '../../../../models/scheduler';

test.describe('Appointment resources', () => {
  test.describe('generic.light', onlyTheme('generic.light'), () => {
    test('Resource color should be correct for the complex resource id without grouping', async ({ page }) => {
      await createWidget(page, 'dxScheduler', {
        currentDate: new Date(2015, 6, 10),
        views: ['week'],
        currentView: 'week',
        editing: true,
        dataSource: [{
          text: 'a',
          allDay: true,
          startDate: new Date(2015, 6, 10, 0),
          endDate: new Date(2015, 6, 10, 0, 30),
          ownerId: { _value: 'guid-1' },
        }, {
          text: 'b',
          allDay: true,
          startDate: new Date(2015, 6, 10, 0),
          endDate: new Date(2015, 6, 10, 0, 30),
          ownerId: { _value: 'guid-2' },
        }, {
          text: 'c',
          startDate: new Date(2015, 6, 10, 2),
          endDate: new Date(2015, 6, 10, 2, 30),
          ownerId: { _value: 'guid-3' },
        }],
        resources: [
          {
            // @ts-expect-error private option
            field: 'ownerId',
            dataSource: [
              {
                id: { _value: 'guid-1' },
                text: 'one',
                color: 'rgb(255, 0, 0)',
              },
              {
                id: { _value: 'guid-2' },
                text: 'two',
                color: 'rgb(0, 128, 0)',
              },
              {
                id: { _value: 'guid-3' },
                text: 'three',
                color: 'rgb(255, 255, 0)',
              },
            ],
          },
        ],
        height: 600,
      });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
      const appointmentA = scheduler.getAppointment('a');
      const appointmentB = scheduler.getAppointment('b');
      const appointmentC = scheduler.getAppointment('c');

      await expect.poll(() => appointmentA.getColor()).toBe('rgb(255, 0, 0)');
      await expect.poll(() => appointmentB.getColor()).toBe('rgb(0, 128, 0)');
      await expect.poll(() => appointmentC.getColor()).toBe('rgb(255, 255, 0)');
    });
  });
});
