import React, { useCallback, useState } from 'react';
import DataGrid, { Column, Editing, FilterRow } from 'devextreme-react/data-grid';
import SelectBox, { type SelectBoxTypes } from 'devextreme-react/select-box';

import deMessages from 'devextreme/localization/messages/de.json';
import frMessages from 'devextreme/localization/messages/fr.json';
import { locale, loadMessages, formatMessage } from 'devextreme-react/common/core/localization';

import service from './data.ts';

const editPopupOptions = {
  width: 700,
  height: 345,
};

const amountEditorOptions = {
  format: 'currency',
  showClearButton: true,
};

const selectBoxInputAttr = { id: 'selectInput' };

locale(sessionStorage.getItem('intlLocale') || 'en');

loadMessages(deMessages);
loadMessages(frMessages);
loadMessages(service.getDictionary());

const App = () => {
  const [localeState, setLocaleState] = useState(sessionStorage.getItem('intlLocale') || 'en');
  const locales = service.getLocales();
  const payments = service.getPayments();

  const changeLocale = useCallback((e: SelectBoxTypes.ValueChangedEvent) => {
    sessionStorage.setItem('intlLocale', e.value);
    setLocaleState(e.value);
    document.location.reload();
  }, [setLocaleState]);

  return (
    <div>
      <DataGrid
        dataSource={payments}
        keyExpr="PaymentId"
      >
        <Editing
          mode="popup"
          allowUpdating={true}
          popup={editPopupOptions}
        />
        <FilterRow
          visible={true}
          applyFilter="auto"
        />
        <Column
          dataField="PaymentId"
          caption={formatMessage('Number')}
          allowEditing={false}
          width={100}
        />
        <Column
          dataField="ContactName"
          caption={formatMessage('Contact')}
        />
        <Column
          dataField="CompanyName"
          caption={formatMessage('Company')}
        />
        <Column
          dataField="Amount"
          caption={formatMessage('Amount')}
          dataType="number"
          format="currency"
          editorOptions={amountEditorOptions}
        />
        <Column
          dataField="PaymentDate"
          caption={formatMessage('PaymentDate')}
          dataType="date"
        />
      </DataGrid>
      <div className="options">
        <div className="caption">Options</div>
        <div className="option">
          <label htmlFor="selectInput">Language</label>
          &nbsp;
          <SelectBox
            items={locales}
            valueExpr="Value"
            displayExpr="Name"
            value={localeState}
            onValueChanged={changeLocale}
            inputAttr={selectBoxInputAttr}
          />
        </div>
      </div>
    </div>
  );
};

export default App;
