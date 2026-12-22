import React, { useCallback, useMemo, useState } from 'react';

import Scheduler from 'devextreme-react/scheduler';
import type { SchedulerTypes } from 'devextreme-react/scheduler';
import type { FormRef } from 'devextreme-react/form';
import notify from 'devextreme/ui/notify';
import { data, dinnerTime, holidays } from './data.ts';
import Utils from './utils.ts';
import DataCell from './DataCell.tsx';
import DataCellMonth from './DataCellMonth.tsx';
import DateCell from './DateCell.tsx';
import TimeCell from './TimeCell.tsx';

const currentDate = new Date(2021, 3, 27);
const views: SchedulerTypes.ViewType[] = ['workWeek', 'month'];
const formatHour = (hours: number) => new Date(2021, 0, 1, hours).toLocaleTimeString('en-US', {
  hour: 'numeric',
  minute: '2-digit',
});

const disabledDatesDescription = () => {
  const disabledDates = holidays
    .filter((date) => !Utils.isWeekend(date))
    .map((date) => new Date(date).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    );
  if (disabledDates?.length === 1) {
    return `${disabledDates} is a disabled date`;
  }
  if (disabledDates?.length > 1) {
    return `${disabledDates.join(', ')} are disabled dates`;
  }
  return '';
};

const disabledTimeDescription = () => {
  const from = formatHour(dinnerTime.from);
  const to = formatHour(dinnerTime.to);
  return `The time range from ${from} to ${to} is disabled on all days`;
};

const ariaDescription = () => [disabledDatesDescription(), disabledTimeDescription()]
  .filter(Boolean)
  .join('. ');

const notifyDisableDate = () => {
  notify('Cannot create or move an appointment/event to disabled time/date regions.', 'warning', 1000);
};

const onContentReady = (e: SchedulerTypes.ContentReadyEvent) => {
  const element = e.component?.element();
  element && setComponentAria(element);
};

const applyDisableDatesToDateEditors = (form: ReturnType<FormRef['instance']>) => {
  const startDateEditor = form.getEditor('startDate');
  startDateEditor?.option('disabledDates', holidays);

  const endDateEditor = form.getEditor('endDate');
  endDateEditor?.option('disabledDates', holidays);
};

const onAppointmentFormOpening = (e: SchedulerTypes.AppointmentFormOpeningEvent) => {
  if (e.appointmentData?.startDate) {
    const startDate = new Date(e.appointmentData.startDate);
    if (!Utils.isValidAppointmentDate(startDate)) {
      e.cancel = true;
      notifyDisableDate();
    }
    applyDisableDatesToDateEditors(e.form);
  }
};

const onAppointmentAdding = (e: SchedulerTypes.AppointmentAddingEvent) => {
  const isValidAppointment = Utils.isValidAppointment(e.component, e.appointmentData);
  if (!isValidAppointment) {
    e.cancel = true;
    notifyDisableDate();
  }
};

const onAppointmentUpdating = (e: SchedulerTypes.AppointmentUpdatingEvent) => {
  const isValidAppointment = Utils.isValidAppointment(e.component, e.newData);
  if (!isValidAppointment) {
    e.cancel = true;
    notifyDisableDate();
  }
};

const setComponentAria = (element: HTMLElement) => {
  const prevAria = element.getAttribute('aria-label') || '';
  const description = ariaDescription();
  const nextAria = `${prevAria}${description ? ` ${description}` : ''}`;
  element.setAttribute('aria-label', nextAria);
};

const App = () => {
  const [currentView, setCurrentView] = useState<SchedulerTypes.ViewType>(views[0]);

  const DataCellComponent = useMemo(() => (
    currentView === 'month' ? DataCellMonth : DataCell
  ), [currentView]);

  const onCurrentViewChange = useCallback((value) => setCurrentView(value), [setCurrentView]);

  const renderDateCell = useCallback((itemData) => (
    <DateCell itemData={itemData} currentView={currentView} />
  ), [currentView]);

  return (
    <Scheduler
      dataSource={data}
      views={views}
      defaultCurrentDate={currentDate}
      currentView={currentView}
      onCurrentViewChange={onCurrentViewChange}
      height={730}
      showAllDayPanel={false}
      firstDayOfWeek={0}
      startDayHour={9}
      endDayHour={19}
      dataCellComponent={DataCellComponent}
      dateCellRender={renderDateCell}
      timeCellComponent={TimeCell}
      onContentReady={onContentReady}
      onAppointmentFormOpening={onAppointmentFormOpening}
      onAppointmentAdding={onAppointmentAdding}
      onAppointmentUpdating={onAppointmentUpdating}
    />
  );
};

export default App;
