import type { Properties as AccordionProperties } from 'devextreme/ui/accordion';
import type { Properties as ActionSheetProperties } from 'devextreme/ui/action_sheet';
import type { Properties as AutocompleteProperties } from 'devextreme/ui/autocomplete';
import type { Properties as ButtonProperties } from 'devextreme/ui/button';
import type { Properties as ButtonGroupProperties } from 'devextreme/ui/button_group';
import type { Properties as CalendarProperties } from 'devextreme/ui/calendar';
import type { Properties as CardViewProperties } from 'devextreme/ui/card_view';
import type { Properties as ChatProperties } from 'devextreme/ui/chat';
import type { Properties as CheckBoxProperties } from 'devextreme/ui/check_box';
import type { Properties as ColorBoxProperties } from 'devextreme/ui/color_box';
import type { Properties as ContextMenuProperties } from 'devextreme/ui/context_menu';
import type { Properties as DataGridProperties } from 'devextreme/ui/data_grid';
import type { Properties as DateBoxProperties } from 'devextreme/ui/date_box';
import type { Properties as DateRangeBoxProperties } from 'devextreme/ui/date_range_box';
import type { Properties as DraggableProperties } from 'devextreme/ui/draggable';
import type { Properties as DrawerProperties } from 'devextreme/ui/drawer';
import type { Properties as DropDownBoxProperties } from 'devextreme/ui/drop_down_box';
import type { Properties as DropDownButtonProperties } from 'devextreme/ui/drop_down_button';
import type { Properties as FileManagerProperties } from 'devextreme/ui/file_manager';
import type { Properties as FileUploaderProperties } from 'devextreme/ui/file_uploader';
import type { Properties as FilterBuilderProperties } from 'devextreme/ui/filter_builder';
import type { Properties as FormProperties } from 'devextreme/ui/form';
import type { Properties as GalleryProperties } from 'devextreme/ui/gallery';
import type { Properties as GanttProperties } from 'devextreme/ui/gantt';
import type { Properties as HtmlEditorProperties } from 'devextreme/ui/html_editor';
import type { Properties as ListProperties } from 'devextreme/ui/list';
import type { Properties as LoadIndicatorProperties } from 'devextreme/ui/load_indicator';
import type { Properties as LoadPanelProperties } from 'devextreme/ui/load_panel';
import type { Properties as LookupProperties } from 'devextreme/ui/lookup';
import type { Properties as MapProperties } from 'devextreme/ui/map';
import type { Properties as MenuProperties } from 'devextreme/ui/menu';
import type { Properties as MultiViewProperties } from 'devextreme/ui/multi_view';
import type { Properties as NumberBoxProperties } from 'devextreme/ui/number_box';
import type { Properties as OverlayProperties } from 'devextreme/ui/overlay';
import type { Properties as PaginationProperties } from 'devextreme/ui/pagination';
import type { Properties as PivotGridProperties } from 'devextreme/ui/pivot_grid';
import type { Properties as PivotGridFieldChooserProperties } from 'devextreme/ui/pivot_grid_field_chooser';
import type { Properties as PopoverProperties } from 'devextreme/ui/popover';
import type { Properties as PopupProperties } from 'devextreme/ui/popup';
import type { Properties as ProgressBarProperties } from 'devextreme/ui/progress_bar';
import type { Properties as RadioGroupProperties } from 'devextreme/ui/radio_group';
import type { Properties as RangeSliderProperties } from 'devextreme/ui/range_slider';
import type { Properties as SchedulerProperties } from 'devextreme/ui/scheduler';
import type { Properties as ScrollViewProperties } from 'devextreme/ui/scroll_view';
import type { Properties as SelectBoxProperties } from 'devextreme/ui/select_box';
import type { Properties as SliderProperties } from 'devextreme/ui/slider';
import type { Properties as SortableProperties } from 'devextreme/ui/sortable';
import type { Properties as SpeechToTextProperties } from 'devextreme/ui/speech_to_text';
import type { Properties as SpeedDialActionProperties } from 'devextreme/ui/speed_dial_action';
import type { Properties as SplitterProperties } from 'devextreme/ui/splitter';
import type { Properties as StepperProperties } from 'devextreme/ui/stepper';
import type { Properties as SwitchProperties } from 'devextreme/ui/switch';
import type { Properties as TabPanelProperties } from 'devextreme/ui/tab_panel';
import type { Properties as TabsProperties } from 'devextreme/ui/tabs';
import type { Properties as TagBoxProperties } from 'devextreme/ui/tag_box';
import type { Properties as TextAreaProperties } from 'devextreme/ui/text_area';
import type { Properties as TextBoxProperties } from 'devextreme/ui/text_box';
import type { Properties as TileViewProperties } from 'devextreme/ui/tile_view';
import type { Properties as ToastProperties } from 'devextreme/ui/toast';
import type { Properties as ToolbarProperties } from 'devextreme/ui/toolbar';
import type { Properties as TooltipProperties } from 'devextreme/ui/tooltip';
import type { Properties as TreeListProperties } from 'devextreme/ui/tree_list';
import type { Properties as TreeViewProperties } from 'devextreme/ui/tree_view';
import type { Properties as ValidationSummaryProperties } from 'devextreme/ui/validation_summary';
import type { Properties as ValidatorProperties } from 'devextreme/ui/validator';
import type { Properties as BarGaugeProperties } from 'devextreme/viz/bar_gauge';
import type { Properties as BulletProperties } from 'devextreme/viz/bullet';
import type { Properties as ChartProperties } from 'devextreme/viz/chart';
import type { Properties as CircularGaugeProperties } from 'devextreme/viz/circular_gauge';
import type { Properties as FunnelProperties } from 'devextreme/viz/funnel';
import type { Properties as LinearGaugeProperties } from 'devextreme/viz/linear_gauge';
import type { Properties as PieChartProperties } from 'devextreme/viz/pie_chart';
import type { Properties as PolarChartProperties } from 'devextreme/viz/polar_chart';
import type { Properties as RangeSelectorProperties } from 'devextreme/viz/range_selector';
import type { Properties as SankeyProperties } from 'devextreme/viz/sankey';
import type { Properties as SparklineProperties } from 'devextreme/viz/sparkline';
import type { Properties as TreeMapProperties } from 'devextreme/viz/tree_map';
import type { Properties as VectorMapProperties } from 'devextreme/viz/vector_map';

export type WidgetName = 'dxAccordion'
  | 'dxActionSheet'
  | 'dxAutocomplete'
  | 'dxBarGauge'
  | 'dxBullet'
  | 'dxButton'
  | 'dxButtonGroup'
  | 'dxCalendar'
  | 'dxCalendarView'
  | 'dxCardView'
  | 'dxChart'
  | 'dxChat'
  | 'dxCheckBox'
  | 'dxCircularGauge'
  | 'dxColorBox'
  | 'dxContextMenu'
  | 'dxDataGrid'
  | 'dxDateBox'
  | 'dxDateRangeBox'
  | 'dxDrawer'
  | 'dxDropDownBox'
  | 'dxDropDownButton'
  | 'dxDropDownMenu'
  | 'dxDraggable'
  | 'dxFileManager'
  | 'dxFileUploader'
  | 'dxFilterBuilder'
  | 'dxForm'
  | 'dxFunnel'
  | 'dxGallery'
  | 'dxHtmlEditor'
  | 'dxLinearGauge'
  | 'dxList'
  | 'dxLoadIndicator'
  | 'dxLoadPanel'
  | 'dxLookup'
  | 'dxMap'
  | 'dxMenu'
  | 'dxMultiView'
  | 'dxNumberBox'
  | 'dxOverlay'
  | 'dxPagination'
  | 'dxPieChart'
  | 'dxPivotGrid'
  | 'dxPivotGridFieldChooser'
  | 'dxPolarChart'
  | 'dxPopover'
  | 'dxPopup'
  | 'dxProgressBar'
  | 'dxRadioGroup'
  | 'dxRangeSelector'
  | 'dxRangeSlider'
  | 'dxSankey'
  | 'dxScheduler'
  | 'dxScrollable'
  | 'dxScrollView'
  | 'dxSelectBox'
  | 'dxSlider'
  | 'dxSortable'
  | 'dxSparkline'
  | 'dxSpeechToText'
  | 'dxSpeedDialAction'
  | 'dxSplitter'
  | 'dxStepper'
  | 'dxSwitch'
  | 'dxTabPanel'
  | 'dxTabs'
  | 'dxTagBox'
  | 'dxTextArea'
  | 'dxTextBox'
  | 'dxTileView'
  | 'dxToast'
  | 'dxToolbar'
  | 'dxTooltip'
  | 'dxTreeList'
  | 'dxTreeMap'
  | 'dxTreeView'
  | 'dxValidationSummary'
  | 'dxValidator'
  | 'dxVectorMap'
  | 'dxGantt';

export interface WidgetOptions {
  dxAccordion: AccordionProperties;
  dxActionSheet: ActionSheetProperties;
  dxAutocomplete: AutocompleteProperties;
  dxBarGauge: BarGaugeProperties;
  dxBullet: BulletProperties;
  dxButton: ButtonProperties;
  dxButtonGroup: ButtonGroupProperties;
  dxCalendar: CalendarProperties;
  dxCardView: CardViewProperties<any, any>;
  dxChart: ChartProperties;
  dxChat: ChatProperties;
  dxCheckBox: CheckBoxProperties;
  dxCircularGauge: CircularGaugeProperties;
  dxColorBox: ColorBoxProperties;
  dxContextMenu: ContextMenuProperties;
  dxDataGrid: DataGridProperties;
  dxDateBox: DateBoxProperties;
  dxDateRangeBox: DateRangeBoxProperties;
  dxDrawer: DrawerProperties;
  dxDropDownBox: DropDownBoxProperties;
  dxDropDownButton: DropDownButtonProperties;
  dxDraggable: DraggableProperties;
  dxFileManager: FileManagerProperties;
  dxFileUploader: FileUploaderProperties;
  dxFilterBuilder: FilterBuilderProperties;
  dxForm: FormProperties;
  dxFunnel: FunnelProperties;
  dxGallery: GalleryProperties;
  dxHtmlEditor: HtmlEditorProperties;
  dxLinearGauge: LinearGaugeProperties;
  dxList: ListProperties;
  dxLoadIndicator: LoadIndicatorProperties;
  dxLoadPanel: LoadPanelProperties;
  dxLookup: LookupProperties;
  dxMap: MapProperties;
  dxMenu: MenuProperties;
  dxMultiView: MultiViewProperties;
  dxNumberBox: NumberBoxProperties;
  dxOverlay: OverlayProperties;
  dxPagination: PaginationProperties;
  dxPieChart: PieChartProperties;
  dxPivotGrid: PivotGridProperties;
  dxPivotGridFieldChooser: PivotGridFieldChooserProperties;
  dxPolarChart: PolarChartProperties;
  dxPopover: PopoverProperties;
  dxPopup: PopupProperties;
  dxProgressBar: ProgressBarProperties;
  dxRadioGroup: RadioGroupProperties;
  dxRangeSelector: RangeSelectorProperties;
  dxRangeSlider: RangeSliderProperties;
  dxSankey: SankeyProperties;
  dxScheduler: SchedulerProperties;
  dxScrollView: ScrollViewProperties;
  dxSelectBox: SelectBoxProperties;
  dxSlider: SliderProperties;
  dxSortable: SortableProperties;
  dxSparkline: SparklineProperties;
  dxSpeechToText: SpeechToTextProperties;
  dxSpeedDialAction: SpeedDialActionProperties;
  dxSplitter: SplitterProperties;
  dxStepper: StepperProperties;
  dxSwitch: SwitchProperties;
  dxTabPanel: TabPanelProperties;
  dxTabs: TabsProperties;
  dxTagBox: TagBoxProperties;
  dxTextArea: TextAreaProperties;
  dxTextBox: TextBoxProperties;
  dxTileView: TileViewProperties;
  dxToast: ToastProperties;
  dxToolbar: ToolbarProperties;
  dxTooltip: TooltipProperties;
  dxTreeList: TreeListProperties;
  dxTreeMap: TreeMapProperties;
  dxTreeView: TreeViewProperties;
  dxValidationSummary: ValidationSummaryProperties;
  dxValidator: ValidatorProperties;
  dxVectorMap: VectorMapProperties;
  dxGantt: GanttProperties;
}
