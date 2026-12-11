import { Injectable } from '@angular/core';

export interface OrgItem {
  ID: string;

  Name: string;

  Type?: string;

  ParentID?: string;
}

const orgItems: OrgItem[] = [
  {
    ID: '106',
    Name: 'Development',
    Type: 'root',
  },
  {
    ID: '107',
    Name: 'WinForms Team',
    Type: 'team',
    ParentID: '106',
  },
  {
    ID: '109',
    Name: 'Javascript Team',
    Type: 'team',
    ParentID: '106',
  },
  {
    ID: '110',
    Name: 'ASP.NET Team',
    Type: 'team',
    ParentID: '106',
  },
  {
    ID: '112',
    Name: 'Ana Trujillo',
    Type: 'employee',
    ParentID: '107',
  },
  {
    ID: '113',
    Name: 'Antonio Moreno',
    Type: 'employee',
    ParentID: '107',
  },
  {
    ID: '115',
    Name: 'Christina Berglund',
    Type: 'employee',
    ParentID: '109',
  },
  {
    ID: '116',
    Name: 'Hanna Moos',
    Type: 'employee',
    ParentID: '109',
  },
  {
    ID: '119',
    Name: 'Laurence Lebihan',
    Type: 'employee',
    ParentID: '110',
  },
  {
    ID: '122',
    Name: 'Patricio Simpson',
    Type: 'employee',
    ParentID: '110',
  },
  {
    ID: '123',
    Name: 'Francisco Chang',
    Type: 'employee',
    ParentID: '110',
  },
];

@Injectable()
export class Service {
  getOrgItems() {
    return orgItems;
  }
}
