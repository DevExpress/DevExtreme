import CardView from 'devextreme/ui/card_view';
import type {
  CardHeader, CardInfo, CardTemplateData, Properties,
} from 'devextreme/ui/card_view';
import type Widget from 'devextreme/ui/widget/ui.widget';

interface Vehicle {
  ID: number;
  Name: string;
}

const renderAnnotatedCard = ({ card }: CardTemplateData<Vehicle, number>): string => `${card.key.toFixed()} ${card.data.Name}`;

const vehicleOptions: Properties<Vehicle, number> = {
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
};

declare const cardView: CardView<Vehicle, number>;

const untypedOptions: Properties = {};

const typedCardViewWithUntypedOptions = new CardView<Vehicle, number>(document.createElement('div'), untypedOptions);

const allOptions: Properties = cardView.option();

const cardViewAsWidget: Widget<Properties> = cardView;

type CardHeaderTemplateFunction = Extract<NonNullable<CardHeader['template']>, (...args: never[]) => unknown>;

const callCardHeaderTemplate = (template: CardHeaderTemplateFunction, data: CardTemplateData): unknown => template(data);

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
