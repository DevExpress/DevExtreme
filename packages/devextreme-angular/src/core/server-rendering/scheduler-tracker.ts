import { ServerRenderingTracker, type ServerRenderingOptionChange } from './tracker';

const RESOURCE_OPTIONS = ['resources', 'groups', 'views', 'currentView'];

export class SchedulerServerRenderingTracker extends ServerRenderingTracker {
  protected isPending(dataSource: any): boolean {
    return super.isPending(dataSource) || this.isLoadingResources();
  }

  protected startsLoading(e: ServerRenderingOptionChange): boolean {
    return super.startsLoading(e) || RESOURCE_OPTIONS.includes(e.name);
  }

  private isLoadingResources(): boolean {
    const resources = this.instance.resourceManager?.resources;

    return Array.isArray(resources)
      && resources.some((resource) => resource?.dataSource?.isLoading?.() === true);
  }
}
