Reasoning models analyze a request before they generate a response. DevExtreme Chat can display the model's reasoning in a collapsible panel above the response text.

This demo uses [Azure OpenAI](https://azure.microsoft.com/en-us/products/ai-services/openai-service) to stream reasoning summaries and responses. Click a card in the empty Chat or ask your own question. Expand the "Thinking..." panel to read reasoning steps as the model generates them. Once the response begins, the panel header displays how long the model was thinking.
<!--split-->

Specify a text message's [reasoning](/Documentation/ApiReference/UI_Components/dxChat/Types/TextMessage/#reasoning) field to display the reasoning panel. The [Reasoning](/Documentation/ApiReference/UI_Components/dxChat/Types/Reasoning/) object supports the following fields:

- **text**    
The reasoning text. A paragraph that contains only bold text (`**Title**`) starts a new step and becomes the step title.
- **duration**    
The reasoning time in seconds. If you do not specify this field, the Chat measures the time itself.
- **isCompleted**    
Specifies whether reasoning is over. The Chat completes reasoning automatically when the message receives response text. Set this field to `true` if a request fails or a user stops it before the response begins.

This demo renders responses from Markdown and uses a custom [messageTemplate](/Documentation/ApiReference/UI_Components/dxChat/Configuration/#messageTemplate). To display the reasoning panel in templated messages, enable the [reasoningOptions](/Documentation/ApiReference/UI_Components/dxChat/Configuration/reasoningOptions/).**showInMessageTemplate** option.

## Stream Reasoning

The demo calls the Azure OpenAI Responses API and requests a reasoning summary. When a user sends a message, the demo adds an assistant message with an empty **reasoning** object, and the Chat displays the "Thinking..." header. As new chunks arrive, the demo updates the message in the data store with a `dataSource.store().push(...)` call. The panel keeps its expanded state between updates. Review the `getAIResponseStream` function for implementation details.
