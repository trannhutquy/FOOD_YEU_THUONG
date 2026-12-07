using FoodHub.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FoodHub.Infrastructure.Persistence.Configurations;

public class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> b)
    {
        b.ToTable("orders");
        b.HasKey(x => x.Id);

        b.Property(x => x.Status)
            .HasConversion<string>()
            .HasMaxLength(30)
            .IsRequired();

        b.Property(x => x.RejectionReason).HasMaxLength(500);
        b.Property(x => x.CancellationReason).HasMaxLength(500);
        b.Property(x => x.AppliedVoucherCode).HasMaxLength(50);

        b.Property(x => x.ShippingFee)
            .HasConversion(m => m.Amount, v => new Money(v))
            .HasColumnType("numeric(18,2)");

        b.Property(x => x.DiscountAmount)
            .HasConversion(m => m.Amount, v => new Money(v))
            .HasColumnType("numeric(18,2)");

        b.OwnsOne(x => x.DeliveryAddress, address =>
        {
            address.Property(a => a.Street).HasColumnName("DeliveryStreet").HasMaxLength(200).IsRequired();
            address.Property(a => a.Ward).HasColumnName("DeliveryWard").HasMaxLength(100).IsRequired();
            address.Property(a => a.District).HasColumnName("DeliveryDistrict").HasMaxLength(100).IsRequired();
            address.Property(a => a.City).HasColumnName("DeliveryCity").HasMaxLength(100).IsRequired();
            address.Property(a => a.Note).HasColumnName("DeliveryNote").HasMaxLength(300);
        });

        b.OwnsMany(x => x.Items, item =>
        {
            item.ToTable("order_items");
            item.WithOwner().HasForeignKey("OrderId");
            item.Property<Guid>("Id");
            item.HasKey("Id");

            item.Property(i => i.MenuItemId).IsRequired();
            item.Property(i => i.Name).HasMaxLength(200).IsRequired();
            item.Property(i => i.UnitPrice)
                .HasConversion(m => m.Amount, v => new Money(v))
                .HasColumnType("numeric(18,2)");
            item.Property(i => i.Quantity).IsRequired();
            item.Ignore(i => i.LineTotal);
        });

        b.Navigation(x => x.Items).UsePropertyAccessMode(PropertyAccessMode.Field);

        b.Ignore(x => x.Subtotal);
        b.Ignore(x => x.Total);

        b.HasIndex(x => x.CustomerId);
        b.HasIndex(x => x.RestaurantId);
        b.HasIndex(x => x.ShipperId);

        b.HasOne<User>().WithMany().HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Shipper>().WithMany().HasForeignKey(x => x.ShipperId).OnDelete(DeleteBehavior.SetNull);
    }
}
