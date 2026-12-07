import type { Subscription } from '../domain/types'

export interface SubscriptionRepository {
  list(): Promise<Subscription[]>
  save(sub: Subscription): Promise<void> // insert or replace by id
  delete(id: string): Promise<void>
}
