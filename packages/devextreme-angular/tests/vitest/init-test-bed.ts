import { TestBed } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { ServerTestingModule, platformServerTesting } from '@angular/platform-server/testing';
import { setWindow } from 'devextreme/core/utils/window';

export const initBrowserTestBed = (): void => {
  TestBed.initTestEnvironment(
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting(),
  );
};

export const initServerTestBed = (): void => {
  const windowMock: any = {};
  windowMock.window = windowMock;
  setWindow(windowMock);

  TestBed.initTestEnvironment(
    ServerTestingModule,
    platformServerTesting(),
  );
};
