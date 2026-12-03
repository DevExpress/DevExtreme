import { bootstrapApplication } from '@angular/platform-browser';
import {
  enableProdMode, Component, inject, signal,
} from '@angular/core';
import { DxChartModule, DxCheckBoxModule, DxSelectBoxModule } from 'devextreme-angular';
import type { DxChartTypes } from 'devextreme-angular/ui/chart';
import { Service } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  providers: [Service],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  preserveWhitespaces: true,
  imports: [
    DxChartModule,
    DxSelectBoxModule,
    DxCheckBoxModule,
  ],
})
export class AppComponent {
  private readonly service = inject(Service);

  readonly weatherIndicators = this.service.getWeatherIndicators();

  readonly intervals = this.service.getAggregationIntervals();

  readonly functions = this.service.getAggregationFunctions();

  readonly useAggregation = signal(true);

  customizeTooltip(info: DxChartTypes.PointInfo) {
    const { point, seriesName, ...pointInfo } = info as DxChartTypes.RangePointInfo & DxChartTypes.CommonPointInfo;
    const aggregationInfo = point?.aggregationInfo;
    const start: Date | undefined = aggregationInfo?.intervalStart;
    const end: Date | undefined = aggregationInfo?.intervalEnd;
    const handlers: Record<string, (args: typeof pointInfo) => { text: string }> = {
      'Average temperature': ({ argument, value }) => ({
        text: `${(!aggregationInfo
          ? `Date: ${(argument as Date).toDateString()}`
          : `Interval: ${start?.toDateString()} - ${end?.toDateString()}`)
        }<br/>Temperature: ${Number(value).toFixed(2)} °C`,
      }),
      'Temperature range': ({ rangeValue1, rangeValue2 }) => ({
        text: `Interval: ${start?.toDateString()
        } - ${end?.toDateString()
        }<br/>Temperature range: ${rangeValue1
        } - ${rangeValue2} °C`,
      }),
      Precipitation: ({ argument, valueText }) => ({
        text: `Date: ${(argument as Date).toDateString()
        }<br/>Precipitation: ${valueText} mm`,
      }),
    };

    return handlers[seriesName](pointInfo);
  }

  calculateRangeArea(aggregationInfo: Record<string, any>) {
    if (!aggregationInfo.data.length) {
      return [];
    }
    const temp = aggregationInfo.data.map((item: { temp: number }) => item.temp);
    const maxTemp = Math.max.apply(null, temp);
    const minTemp = Math.min.apply(null, temp);

    return {
      date: new Date((aggregationInfo.intervalStart.valueOf() + aggregationInfo.intervalEnd.valueOf()) / 2),
      maxTemp,
      minTemp,
    };
  }
}

bootstrapApplication(AppComponent);
