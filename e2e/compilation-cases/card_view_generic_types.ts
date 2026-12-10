import CardView from 'devextreme/ui/card_view';
import type {
  CardHeader, CardInfo, CardTemplateData, ExplicitTypes,
} from 'devextreme/ui/card_view';

interface Vehicle {
  ID: number;
  Name: string;
}

const renderAnnotatedCard = ({ card }: CardTemplateData<Vehicle, number>): string => `${card.key.toFixed()} ${card.data.Name}`;

type VehicleCardViewTypes = ExplicitTypes<Vehicle, number>;

const renderExplicitlyTypedCard = ({ card }: VehicleCardViewTypes['CardTemplateData']): string => `${card.key.toFixed()} ${card.data.Name}`;

const handleExplicitlyTypedFieldClick = ({ field }: VehicleCardViewTypes['FieldValueClickEvent']): string => `${field.card.key.toFixed()} ${field.card.data.Name}`;

const cardView = new CardView<Vehicle, number>(document.createElement('div'), {
  cardTemplate: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  cardContentTemplate: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  cardFooterTemplate: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  cardCover: {
    imageExpr: 'Image',
    altExpr: 'Name',
    template: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  },
  cardHeader: {
    template: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  },
  columns: [{
    dataField: 'Name',
    fieldTemplate: ({ field }) => `${field.card.key.toFixed()} ${field.card.data.Name}`,
    fieldCaptionTemplate: ({ field }) => `${field.card.key.toFixed()} ${field.card.data.Name}`,
    fieldValueTemplate: ({ field }) => `${field.card.key.toFixed()} ${field.card.data.Name}`,
  }],
  onCardClick: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  onCardDblClick: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  onCardPrepared: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  onCardHoverChanged: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  onFocusedCardChanged: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  onFieldCaptionClick: ({ field }) => `${field.card.key.toFixed()} ${field.card.data.Name}`,
  onFieldCaptionDblClick: ({ field }) => `${field.card.key.toFixed()} ${field.card.data.Name}`,
  onFieldCaptionPrepared: ({ field }) => `${field.card.key.toFixed()} ${field.card.data.Name}`,
  onFieldValueClick: ({ field }) => `${field.card.key.toFixed()} ${field.card.data.Name}`,
  onFieldValueDblClick: ({ field }) => `${field.card.key.toFixed()} ${field.card.data.Name}`,
  onFieldValuePrepared: ({ field }) => `${field.card.key.toFixed()} ${field.card.data.Name}`,
  onEditingStart: ({ key, data }) => `${key.toFixed()} ${data.Name}`,
  onInitNewCard: ({ data }) => data.Name,
  onCardInserting: ({ data }) => data.Name,
  onCardInserted: ({ data }) => data.Name,
  onCardUpdating: ({ key, oldData, newData }) => `${key.toFixed()} ${oldData.Name} ${newData.Name}`,
  onCardUpdated: ({ key, data }) => `${key.toFixed()} ${data.Name}`,
  onCardRemoving: ({ key, data }) => `${key.toFixed()} ${data.Name}`,
  onCardRemoved: ({ key, data }) => `${key.toFixed()} ${data.Name}`,
  onSelectionChanged: ({ selectedCardKeys, selectedCardsData }) => `${selectedCardKeys[0]?.toFixed()} ${selectedCardsData[0]?.Name}`,
  onContextMenuPreparing: ({ card }) => card?.Name,
});

const visibleCardNames = cardView.getVisibleCards().map((card) => `${card.key.toFixed()} ${card.data.Name}`);

type CardHeaderTemplateFunction = Extract<NonNullable<CardHeader['template']>, (...args: never[]) => unknown>;

const cardHeaderContainer: Parameters<CardHeaderTemplateFunction>[1] = document.createElement('div');

const getFirstFieldText = (card: CardInfo): string => card.fields[0]?.text ?? '';

const renderUntypedCard = ({ card }: CardTemplateData): string => {
  // @ts-expect-error card data stays unknown without type arguments
  card.data.Name;

  return getFirstFieldText(card);
};

const renderTypedCardWithUntypedHelper = ({ card }: CardTemplateData<Vehicle, number>): string => getFirstFieldText(card);

new CardView(document.createElement('div'), {
  cardTemplate: renderUntypedCard,
  cardCover: {
    imageExpr: 'Image',
    altExpr: 'Name',
    template: renderUntypedCard,
  },
  cardHeader: {
    template: renderUntypedCard,
  },
});
